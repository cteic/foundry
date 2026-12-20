# @cteic/pr-size

## 2.0.0

### Major Changes

- cdeafa0: Default limits now match agents/pr-standards.md: at most 499 changed lines and 9 changed files, down from 400 lines and 25 files. A repo that relied on the old file limit sets `maxFiles` in `.pr-size.json`.

## 1.0.2

### Patch Changes

- 6b83b57: Relicense from AGPL-3.0-only to MIT. Earlier versions keep the licence they were published with.

## 1.0.1

### Patch Changes

- edf5d2b: Publish from CI with npm provenance, so each version links to the build that produced it.

## 1.0.0

### Major Changes

- 8446470: Add `pr-size`, a CLI and GitHub Action that fail a pull request too big to review.
