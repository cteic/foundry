---
'@cteic/go-wasm': major
---

Ship `go-wasm-build`, a command that builds a Go package for `js/wasm`, copies the matching `wasm_exec.js` and writes a `go-wasm.json` manifest with the Go version, sizes and SRI digests. `buildGoWasm` in `@cteic/go-wasm/build` does the same from a script. In the browser, `loadManifest` reads the manifest, `loadWasmExecScript` takes an `integrity` option, and `loadGoWasm` takes `integrity` and throws the new `GoIntegrityError` on a mismatch.
