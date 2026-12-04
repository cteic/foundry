# @cteic/lockfile-guard

## 1.0.0

### Major Changes

- 68e92cf: Add `lockfile-guard`, a CLI that fails CI when a formatter can rewrite a lockfile. It checks that every lockfile is covered by the ignore files the repo's format scripts actually make Prettier read, and that no committed `pnpm-lock.yaml` already carries a formatter's fingerprints. Other lockfile formats get the first check only.
