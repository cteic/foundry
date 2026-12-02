# @cteic/go-wasm

A typed loader for Go programs built with `GOOS=js GOARCH=wasm`, in the browser and in Node. No runtime dependencies.

| It does this                                                      | So that                                                          |
| ----------------------------------------------------------------- | ---------------------------------------------------------------- |
| Compiles with `compileStreaming`, falls back on a wrong MIME type | A host that serves `.wasm` as `application/octet-stream` works   |
| Checks the module's imports against `wasm_exec.js`                | Missing imports fail before the Go program starts                |
| Compares the Go version the module reports with yours             | A different reported version throws `GoVersionMismatchError`     |
| Resolves only when the Go side calls `ready`                      | You never call a function Go has not registered yet              |
| Runs every result through your type guard                         | No `as`: a value from Go has a type only after a guard checks it |
| Maps `{ ok: false, error: { code, message } }` to `GoCallError`   | Callers branch on `error.code`, not on message text              |
| `close()` asks Go to shut down and waits for it to exit           | No leaked Go runtime or global between tests or page views       |

docs/go-wasm.md in this repo explains when to use WebAssembly from Go at all, and what it costs.

## Install

```sh
pnpm add @cteic/go-wasm
```

## The contract with the Go side

The loader creates an object at `globalThis[namespace]` with a `ready(info)` function and passes `namespace` as `os.Args[1]`. The Go program:

1. Registers its functions on that object with `js.FuncOf`.
2. Registers `shutdown()` before it calls `ready({ goVersion: runtime.Version() })`.
3. Blocks until `shutdown()` is called, then releases its functions.
4. Returns `{ ok: true, value }` or `{ ok: false, error: { code, message } }` from every function, and recovers panics into an error result.

`go/cmd/policy-wasm/main.go` in this repo is a complete example.

## Use it in Node

```ts
import { readFile } from 'node:fs/promises';

import { isBoolean, isRecord, loadGoWasm } from '@cteic/go-wasm';
import { findGoVersion, loadWasmExec } from '@cteic/go-wasm/node';

loadWasmExec(); // runs $(go env GOROOT)/lib/wasm/wasm_exec.js

const policy = await loadGoWasm({
  source: new Uint8Array(await readFile('policy.wasm')),
  namespace: 'goPolicy',
  expectedGoVersion: findGoVersion(),
});

function isReport(value: unknown): value is { pass: boolean } {
  return isRecord(value) && isBoolean(value.pass);
}

try {
  const configText = await readFile('.golangci.yml', 'utf8');
  const report = policy.call('checkGolangci', [configText], isReport);
  console.log(report);
} finally {
  await policy.close();
}
```

## Build the module: `go-wasm-build`

The package ships a build command. It builds a Go package with `GOOS=js GOARCH=wasm -trimpath -ldflags='-s -w'`, copies `wasm_exec.js` from the same toolchain (`$(go env GOROOT)/lib/wasm`, or `misc/wasm` before Go 1.24), and writes a manifest:

```sh
pnpm exec go-wasm-build --package ./cmd/policy-wasm --dir go --out public/wasm
```

| Flag         | Default          | Meaning                       |
| ------------ | ---------------- | ----------------------------- |
| `--package`  | required         | Go package to build           |
| `--out`      | required         | Output directory              |
| `--dir`      | `.`              | Directory that holds `go.mod` |
| `--name`     | `<package>.wasm` | Module file name              |
| `--manifest` | `go-wasm.json`   | Manifest file name            |

`public/wasm/go-wasm.json` then holds the Go version, and each file's size and Subresource Integrity digest (sha384):

```json
{
  "goVersion": "go1.27.4",
  "wasm": { "name": "policy-wasm.wasm", "bytes": 3964530, "integrity": "sha384-..." },
  "wasmExec": { "name": "wasm_exec.js", "bytes": 16992, "integrity": "sha384-..." }
}
```

From a build script, `import { buildGoWasm } from '@cteic/go-wasm/build'` takes the same options and returns the manifest.

## Use it in the browser

Serve the build output as static files. The manifest gives the page the Go version and the digests:

```ts
import { loadGoWasm, loadManifest, loadWasmExecScript } from '@cteic/go-wasm';

const manifest = await loadManifest('/wasm/go-wasm.json');
await loadWasmExecScript(`/wasm/${manifest.wasmExec.name}`, {
  integrity: manifest.wasmExec.integrity,
});
const policy = await loadGoWasm({
  // fetch checks the digest and keeps streaming compile.
  source: fetch(`/wasm/${manifest.wasm.name}`, { integrity: manifest.wasm.integrity }),
  namespace: 'goPolicy',
  expectedGoVersion: manifest.goVersion,
});
```

Passing `integrity` to `loadGoWasm` instead makes the loader check the digest itself and throw `GoIntegrityError`. That buffers the whole module first, so it gives up streaming compile. Use it for bytes, as in Node, where `fetch` cannot check.

## Share one module between components

`loadGoWasm` refuses a namespace that is already taken. A UI framework that mounts a component, unmounts it and mounts it again, as some do in development, would then either collide or compile a multi-megabyte module twice. `createSharedGoWasm` loads once per namespace and counts holders:

```ts
import { createSharedGoWasm } from '@cteic/go-wasm';

const shared = createSharedGoWasm(); // one per app, at module scope

// On mount:
const policy = await shared.acquire({ source: fetch('/wasm/policy.wasm'), namespace: 'goPolicy' });
// On unmount:
shared.release('goPolicy');
```

- Call `release` once for every `acquire`, including one that rejected.
- The last `release` closes the module after `closeDelayMs` (default 0 ms, the next task). An `acquire` before then reuses the open module, so an immediate remount costs nothing.
- A failed load is forgotten, so the next `acquire` tries again.
- Never call `close()` on a shared module. `release` does it.

`createSharedResource({ open, close, closeDelayMs })` is the same counter for any other value.

## Guards

`call` takes a type guard for its result. These build one without `as`:

| Guard                     | Accepts                                                                      |
| ------------------------- | ---------------------------------------------------------------------------- |
| `isString`, `isBoolean`   | That primitive                                                               |
| `isNumber`                | A finite number. `NaN` and `Infinity` fail                                   |
| `isSafeInteger`           | An integer at most `2 ** 53 - 1` in size, so one Go did not round in transit |
| `isRecord`                | A plain object, not an array or `null`                                       |
| `isArrayOf(guard)`        | An array whose every item passes `guard`                                     |
| `isOptional(guard)`       | `undefined`, or a value that passes `guard`                                  |
| `isOneOf(['a', 'b'])`     | Exactly one of the listed literals, typed as `'a' \| 'b'`                    |
| `isShape({ key: guard })` | An object whose every listed key passes its guard. Extra keys pass           |

```ts
import { isArrayOf, isOneOf, isOptional, isSafeInteger, isShape, isString } from '@cteic/go-wasm';

const isFinding = isShape({
  rule: isString,
  level: isOneOf(['error', 'warning']),
  line: isOptional(isSafeInteger),
});
const findings = policy.call('findings', [text], isArrayOf(isFinding));
```

With `exactOptionalPropertyTypes`, declare an optional field the guard checks as `field?: T | undefined` if you pass the interface explicitly: `isShape<Finding>({ ... })`.

## Time to ready

Every module carries `timing`, in milliseconds from `performance.now()`:

| Field       | Measures                                                |
| ----------- | ------------------------------------------------------- |
| `compileMs` | Fetch, compile and instantiate                          |
| `readyMs`   | Go's start-up, from running the program to `ready()`    |
| `totalMs`   | The whole `loadGoWasm` call. Report it as time to ready |

```ts
const policy = await loadGoWasm({ source: fetch('/wasm/policy.wasm'), namespace: 'goPolicy' });
reportMetric('go_wasm_ready_ms', policy.timing.totalMs);
```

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

## Errors

| Error                    | When                                                                                                                                      |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `GoRuntimeMissingError`  | `globalThis.Go` is not defined: `wasm_exec.js` was not loaded                                                                             |
| `GoVersionMismatchError` | Imports missing from `wasm_exec.js`, or the reported Go version differs                                                                   |
| `GoExitError`            | Go exited before `ready`, or did not call it within `readyTimeoutMs`                                                                      |
| `GoWasmError`            | The namespace is already taken on `globalThis`                                                                                            |
| `GoCallError`            | Go returned an error result. `code` is Go's code, or a loader code below. `detail` is Go's message alone, and `message` is `code: detail` |

Loader codes, in `loaderErrorCode`: `not_found` (no such function), `bad_result` (not an `{ok, value}` envelope, or the guard rejected the value), `closed` (called after `close()`).

All of them extend `GoWasmError`.

The loader checks imports before starting Go and compares the reported build version with `expectedGoVersion` after `ready`. It does not identify the version of the JavaScript glue itself.

## Tests

`src/loader.test.ts` builds `go/cmd/policy-wasm` and `go/cmd/policy-wasi` with `scripts/build-wasm.mjs`, the repo's own fixture build, which also covers the `wasip1` target that `go-wasm-build` does not and loads the real binaries. The suite needs `go` on `PATH` and skips when it is missing. The binaries go to `testdata/`, which git ignores.
