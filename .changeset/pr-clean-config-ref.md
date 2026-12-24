---
'@cteic/pr-clean': minor
---

Add `--config-ref <ref>` to `pr-clean` and `pr-clean-vale`. It reads `.pr-clean.json`, or the `pr-clean` key in `package.json`, from a git ref and ignores the working tree. Pass the base branch in CI, so a pull request cannot turn off `skip`, `allowAuthors` or `ignore` rules for itself.
