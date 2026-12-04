---
'@cteic/go-wasm': major
---

Add `@cteic/go-wasm`, a typed loader for Go WebAssembly modules in the browser and Node. It waits for the Go side to signal ready, checks the module against `wasm_exec.js` and the expected Go version, validates every value that crosses the boundary with a type guard, maps Go errors to `GoCallError`, and shuts the program down cleanly.
