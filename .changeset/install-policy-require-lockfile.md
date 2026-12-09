---
'@cteic/install-policy': minor
---

Fail when `pnpm-lock.yaml` is missing. Without a lockfile, a Renovate pin picks the newest version in range instead of the installed one, and the shared preset now merges pins on its own.
