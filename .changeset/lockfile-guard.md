---
'@cteic/lockfile-guard': major
---

Add `lockfile-guard`, a CLI that fails CI when a formatter can rewrite a lockfile. It checks that every lockfile is covered by the ignore files the repo's format scripts actually make Prettier read, and that no committed lockfile already carries a formatter's fingerprints.
