---
'@cteic/go-wasm': major
---

Add `createSharedGoWasm`, which loads each Go module once per namespace, counts holders, and closes it after the last `release` with a short delay, so a component that mounts twice reuses the module instead of colliding. A failed load can be retried. `createSharedResource` exposes the same reference counter for any value.
