---
'@cteic/stale-base': minor
---

Do not count merge-only commits on the base as behind. A commit whose tree equals the tree of a parent the branch already has, such as the merge commit a `dev` to `main` release leaves on `main`, no longer fails the next release pull request. The JSON report gains `mergeOnly`.
