# @cteic/go-wasm

## 1.0.0

### Major Changes

- b50717a: Ship `go-wasm-build`, a command that builds a Go package for `js/wasm`, copies the matching `wasm_exec.js` and writes a `go-wasm.json` manifest with the Go version, sizes and SRI digests. `buildGoWasm` in `@cteic/go-wasm/build` does the same from a script. In the browser, `loadManifest` reads the manifest, `loadWasmExecScript` takes an `integrity` option, and `loadGoWasm` takes `integrity` and throws the new `GoIntegrityError` on a mismatch.
- 56a9848: Add `GoCallError.detail`, the Go side's own message without the code. `message` is unchanged: `${code}: ${detail}`.
- 2a24acf: Add guard helpers: `isNumber` (finite numbers only), `isSafeInteger`, `isOptional(guard)`, `isOneOf([...literals])` for a literal union, and `isShape({ key: guard })` for an object, all typed without casts.
- bb65e6c: Clean up failed Go WebAssembly loads, reject occupied global namespaces, and share shutdown across concurrent close calls. Accept WebAssembly responses from other JavaScript realms.
- a643289: Add `@cteic/go-wasm`, a typed loader for Go WebAssembly modules in the browser and Node. It waits for the Go side to signal ready, checks the module against `wasm_exec.js` and the expected Go version, validates every value that crosses the boundary with a type guard, maps Go errors to `GoCallError`, and shuts the program down cleanly.
- ed3d12f: Add `createSharedGoWasm`, which loads each Go module once per namespace, counts holders, and closes it after the last `release` with a short delay, so a component that mounts twice reuses the module instead of colliding. A failed load can be retried. `createSharedResource` exposes the same reference counter for any value.
- 89288ac: Pack `src` (without tests) next to `dist`, so the source maps and declaration maps resolve to real files in a debugger and in go-to-definition.
- 848a9de: Add `GoWasmModule.timing`: `compileMs`, `readyMs` and `totalMs` for a time-to-ready metric. A custom `GoWasmModule` implementation, such as a test stub, must now provide it.
