# Go and WebAssembly

Go compiles to WebAssembly with the standard toolchain. Use it to run Go logic that already exists, such as a validator or a parser, in a browser or a JavaScript runtime, so the rule lives in one place. Do not use it to make a page faster: the module is megabytes, and each call into it pays a boundary cost.

Foundry's example compiles the golangci-lint baseline check (`go/internal/golangci`) three ways. `@cteic/go-wasm` loads the `js/wasm` build.

## Pick a target

| Target                    | Build                                                              | Host                                                 | Choose it when                                                                         |
| ------------------------- | ------------------------------------------------------------------ | ---------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `GOOS=js GOARCH=wasm`     | `go build`, then load with `wasm_exec.js`                          | Browser, Node, Deno                                  | Go must call JavaScript (`syscall/js`), or you want the full Go runtime and goroutines |
| `GOOS=wasip1 GOARCH=wasm` | `go build -buildmode=c-shared`, functions marked `//go:wasmexport` | Any WASI runtime: wasmtime, wazero, Node `node:wasi` | The host is not JavaScript, or you want no glue file and a numeric C-like interface    |
| TinyGo                    | `tinygo build -target wasm` or `-target wasip1`                    | Same as above                                        | Size matters more than full language and library support                               |

`//go:wasmexport` arrived in Go 1.24, and the wasip1 port in Go 1.21 ([Go 1.24 release notes](https://go.dev/doc/go1.24), [Go 1.21 release notes](https://go.dev/doc/go1.21)). An export takes and returns only numbers and pointers, plus a `string` parameter. Passing text in means the host calls an `alloc` export, writes bytes into the module's memory and passes the address. `go/cmd/policy-wasi/main.go` shows the pattern. Its `check_golangci` returns only a finding count, or a negative code for a parse error or a recovered panic. Returning the findings themselves would need a second export that writes JSON into a buffer the host reads.

## Measured sizes

Go 1.27.4, built 2026-12-02 on an Apple M2 Max with `-trimpath`. gzip at level 9, brotli 1.2.1 at quality 11. The same bytes on three builds: Go builds are reproducible, so the host OS does not change them.

| Build                                       | Raw (bytes) |   gzip -9 | brotli -q 11 |
| ------------------------------------------- | ----------: | --------: | -----------: |
| `js/wasm`, policy check                     |   4,025,401 | 1,122,889 |      835,901 |
| `js/wasm`, policy check, `-ldflags='-s -w'` |   3,962,419 | 1,102,699 |      825,844 |
| `wasip1` reactor, policy check              |   3,982,092 | 1,111,924 |      831,227 |
| `wasip1` reactor, `-ldflags='-s -w'`        |   3,919,382 | 1,091,935 |      821,593 |
| `js/wasm`, one `syscall/js` call, `-s -w`   |   1,966,559 |   575,438 |      443,515 |
| `wasm_exec.js` (glue for `js/wasm`)         |      16,992 |       n/a |          n/a |
| TinyGo                                      |   not built |           |              |

About half of the policy build is the Go runtime: the one-line program is already 1.97 MB raw. The rest is `reflect`, `fmt` and the YAML decoder.

TinyGo was not built. `brew install tinygo` fails with `No available formula with the name "tinygo"`, because TinyGo ships from its own tap (`brew tap tinygo-org/tools`), per the [TinyGo macOS install page](https://tinygo.org/getting-started/install/macos/). Its [compatibility matrix](https://tinygo.org/docs/reference/go-compat-matrix/) lists TinyGo 0.45 as supporting Go 1.26 and 1.27. This repo has no TinyGo figures until someone builds it from the tap. TinyGo's `reflect` support is partial, so the YAML decoder used here may not compile under it: unverified.

## Size budgets

Two budgets, because two limits exist:

- **Compressed size** is what the user downloads. Hosts serve `.wasm` with brotli or gzip, so this sets load time.
- **Raw size** is what some hosts cap per file, before compression. Cloudflare Pages refuses any single asset over 25 MiB ([Pages limits](https://developers.cloudflare.com/pages/platform/limits/)), and Workers static assets have the same 25 MiB per-file limit ([Workers limits](https://developers.cloudflare.com/workers/platform/limits/)). A Go module that compresses to 3 MB can still fail to deploy.

Raw size also sets parse and compile time and the starting memory, because the engine reads the whole module.

| Check                           | Where                                                                             |
| ------------------------------- | --------------------------------------------------------------------------------- |
| `scripts/measure-wasm-size.mjs` | Budgets per file. Meets the measure script contract, so `bundle-size.yml` runs it |
| `go-checks.yml`, `wasm` job     | `wasm-max-raw-bytes` and `wasm-max-brotli-bytes` inputs, for a repo with no Node  |

The reusable Go workflow checks the single build configured by `wasm-package`. The Node measurement script checks the `.wasm` files in its configured build directory. It fails on a measured file with no budget. Add each new module to the build output and configure its budget before depending on this check.

## How Go runs in the browser

- **One thread.** `GOARCH=wasm` has no threads. Goroutines are real, but the Go scheduler runs them all on the page's one thread, between JavaScript tasks. A CPU-bound goroutine blocks the page. Move heavy work to a Web Worker.
- **A JavaScript call into Go pauses the event loop.** The `syscall/js` docs say a Go function called from JavaScript runs on a new goroutine, and the event loop waits for it. So a Go callback that waits on anything async, such as `http.Client` (which uses `fetch`), deadlocks at once. Start a goroutine for blocking work and return a Promise.
- **Memory only grows.** The heap lives in one `WebAssembly.Memory`. The Go garbage collector frees objects inside it, but the memory never shrinks back to the browser. Close a module you no longer need: `close()` lets the Go program exit.
- **Release every `js.Func`.** A function passed to JavaScript stays alive until Go calls `Release`. The example releases both on shutdown.
- **`syscall/js` is experimental** and exempt from the Go compatibility promise, per its package doc.

## What does not work

| Feature                            | In `js/wasm`                                                        | In `wasip1`                            |
| ---------------------------------- | ------------------------------------------------------------------- | -------------------------------------- |
| `os` files                         | Fail with "not implemented", unless the host provides an `fs` shim  | Work in directories the host pre-opens |
| `net`, raw sockets                 | No                                                                  | No socket creation in preview 1        |
| `net/http` client                  | Works through `fetch`, but never from inside a `js.FuncOf` callback | No                                     |
| Blocking call inside a JS callback | Deadlocks the page                                                  | Not applicable                         |
| `os/exec`, signals, cgo            | No                                                                  | No                                     |
| Threads, `GOMAXPROCS` above 1      | No                                                                  | No                                     |

## The boundary costs

Every call copies its arguments. A string crosses as UTF-8 bytes into Go's memory and back. `js.Value` crossing the other way is a handle into a table that `wasm_exec.js` keeps.

Measured on an Apple M2 Max, Node 24.16, Go 1.27.4, median of 3 runs of 2,000 calls:

| Work                                                       | Time per call |
| ---------------------------------------------------------- | ------------: |
| Load: compile, instantiate, wait for ready                 |   43 ms, once |
| Call that fails argument checks at once                    |         24 µs |
| Parse and compare the 3.3 kB baseline, through WebAssembly |        600 µs |
| Same parse and compare, native Go benchmark                |        122 µs |

`@cteic/go-wasm` returns the load row for every real load as `module.timing` (`compileMs`, `readyMs`, `totalMs`), so a page can report its own time to ready.

So batch the work: one call with the whole config beats a call per field. A loop of tiny calls from JavaScript into Go spends its time on the boundary.

## Numbers cross as float64

`syscall/js` turns every Go number into a JavaScript number, which is an IEEE 754 float64. A float64 holds every integer up to 2^53 - 1 (9,007,199,254,740,991) exactly. Above that it rounds, with no error: Go's `int64(9007199254740993)` arrives as `9007199254740992`. Floats lose decimal precision the same way, so `0.1 + 0.2` is not `0.3` on either side.

Send money and any integer that can exceed 2^53 - 1 as a decimal string, and parse it at each end. Amounts in minor currency units, nanosecond timestamps, database IDs and `uint64` values all qualify.

```go
// Go: format the exact value as text.
return map[string]any{"ok": true, "value": map[string]any{
	"totalMinor": strconv.FormatUint(totalMinor, 10),
}}
```

```ts
// TypeScript: check the text, then parse it into a type that keeps every digit.
function isDecimal(value: unknown): value is string {
  return isString(value) && /^\d+$/.test(value);
}
const quote = module.call('quote', [order], isShape({ totalMinor: isDecimal }));
const totalMinor = BigInt(quote.totalMinor);
```

For a number that must stay a number, `isSafeInteger` rejects a value that may have been rounded.

## Content Security Policy

A page with a Content Security Policy must allow WebAssembly compilation, or `loadGoWasm` rejects before Go starts and the browser reports a CSP violation. The smallest policy for a same-origin build is:

```http
Content-Security-Policy: script-src 'self' 'wasm-unsafe-eval'
```

| Source               | Why                                                                                  |
| -------------------- | ------------------------------------------------------------------------------------ |
| `'self'`             | Loads `wasm_exec.js` with a script tag from your own origin                          |
| `'wasm-unsafe-eval'` | Allows `WebAssembly.compile`, `compileStreaming` and `instantiate`, and nothing else |

- Do not use `'unsafe-eval'` instead. It also allows WebAssembly, but it allows JavaScript `eval()` as well.
- With no `script-src`, the browser uses `default-src`.
- `fetch()` of the `.wasm` file and the manifest falls under `connect-src`, which also falls back to `default-src`. If your policy sets either, include `'self'`.

Sources: the [CSP Level 3 WebAssembly integration](https://w3c.github.io/webappsec-csp/#can-compile-wasm-bytes), which blocks compilation unless `script-src` (or `default-src`) holds `'unsafe-eval'` or `'wasm-unsafe-eval'`; MDN [`script-src`](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/script-src#unsafe_webassembly_execution) and [`connect-src`](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/connect-src).

## Load a module

`@cteic/go-wasm` handles an unexpected MIME type, waits for Go to be ready and checks the values returned by Go. It checks imports and compares the build version reported by the module with `expectedGoVersion`. It cannot identify the version of `wasm_exec.js` itself. [Its README](../packages/go-wasm/README.md) has the full API.

```ts
import { isBoolean, isRecord, loadGoWasm, loadWasmExecScript } from '@cteic/go-wasm';

await loadWasmExecScript('/wasm/wasm_exec.js');
const policy = await loadGoWasm({
  source: fetch('/wasm/policy.wasm'),
  namespace: 'goPolicy',
  expectedGoVersion: 'go1.27.4',
});

function isReport(value: unknown): value is { pass: boolean } {
  return isRecord(value) && isBoolean(value.pass);
}

try {
  const response = await fetch('/config/.golangci.yml');
  if (!response.ok) throw new Error('Could not load the Go lint config.');
  const configText = await response.text();
  const report = policy.call('checkGolangci', [configText], isReport);
  console.log(report);
} finally {
  await policy.close();
}
```

Ship `wasm_exec.js` from the same toolchain as the module. It sits in `$(go env GOROOT)/lib/wasm/`. Go 1.24 moved it there from `misc/wasm` ([Go 1.24 release notes](https://go.dev/doc/go1.24)), and `@cteic/go-wasm/node` looks in both places.

## Build a module for an app

`@cteic/go-wasm` ships `go-wasm-build`. It builds the package for `js/wasm` with release flags, copies the `wasm_exec.js` from the same toolchain, and writes `go-wasm.json` with the Go version and each file's size and SRI digest. The page reads that manifest with `loadManifest`, so `expectedGoVersion` and the digests never drift from the build.

```sh
pnpm exec go-wasm-build --package ./cmd/app --dir go --out public/wasm
```

## Build the example

```sh
node packages/go-wasm/scripts/build-wasm.mjs   # writes packages/go-wasm/testdata/
node scripts/measure-wasm-size.mjs             # prints the size table, fails over budget
```

`scripts/build-wasm.mjs` builds this repo's test fixtures, including the `wasip1` reactor. An app uses `go-wasm-build` instead.

Built `.wasm` files are never committed. The loader tests build them first, and skip when `go` is not on `PATH`.
