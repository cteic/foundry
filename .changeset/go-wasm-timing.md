---
'@cteic/go-wasm': major
---

Add `GoWasmModule.timing`: `compileMs`, `readyMs` and `totalMs` for a time-to-ready metric. A custom `GoWasmModule` implementation, such as a test stub, must now provide it.
