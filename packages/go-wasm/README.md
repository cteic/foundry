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

## Use it in the browser

Serve `wasm_exec.js` from the toolchain that built the module, next to the `.wasm` file. Write the Go version to your build output so the page can check it.

```ts
import { loadGoWasm, loadWasmExecScript } from '@cteic/go-wasm';

await loadWasmExecScript('/wasm/wasm_exec.js');
const policy = await loadGoWasm({
  source: fetch('/wasm/policy.wasm'),
  namespace: 'goPolicy',
  expectedGoVersion: 'go1.27.4',
});
```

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

## Errors

| Error                    | When                                                                                                                                      |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `GoRuntimeMissingError`  | `globalThis.Go` is not defined: `wasm_exec.js` was not loaded                                                                             |
| `GoVersionMismatchError` | Imports missing from `wasm_exec.js`, or the reported Go version differs                                                                   |
| `GoExitError`            | Go exited before `ready`, or did not call it within `readyTimeoutMs`                                                                      |
| `GoWasmError`            | The namespace is already taken on `globalThis`                                                                                            |
| `GoCallError`            | Go returned an error result. `code` is Go's code, or a loader code below. `detail` is Go's message alone, and `message` is `code: detail` |

Loader codes, in `loaderErrorCode`: `not_found` (no such function), `bad_result` (not an `{ok, value}` envelope, or the guard rejected the value), `closed` (called after `close()`).

All four extend `GoWasmError`.

The loader checks imports before starting Go and compares the reported build version with `expectedGoVersion` after `ready`. It does not identify the version of the JavaScript glue itself.

## Tests

`src/loader.test.ts` builds `go/cmd/policy-wasm` and `go/cmd/policy-wasi` with `scripts/build-wasm.mjs` and loads the real binaries. The suite needs `go` on `PATH` and skips when it is missing. The binaries go to `testdata/`, which git ignores.
