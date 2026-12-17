---
'@cteic/pr-clean': minor
---

Add `pr-clean-vale`, which runs Vale with a shared config on the prose lines a branch adds. The package ships the config and the write-good, alex and AISpeak styles. The reusable workflow runs it with the `vale` input. Existing callers see no change.
