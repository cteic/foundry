---
'@cteic/go-wasm': major
---

Add `GoCallError.detail`, the Go side's own message without the code. `message` is unchanged: `${code}: ${detail}`.
