# @cteic/stale-base

## 1.1.0

### Minor Changes

- 911eacb: Do not count merge-only commits on the base as behind. A commit whose tree equals the tree of a parent the branch already has, such as the merge commit a `dev` to `main` release leaves on `main`, no longer fails the next release pull request. The JSON report gains `mergeOnly`.

## 1.0.2

### Patch Changes

- 6b83b57: Relicense from AGPL-3.0-only to MIT. Earlier versions keep the licence they were published with.

## 1.0.1

### Patch Changes

- edf5d2b: Publish from CI with npm provenance, so each version links to the build that produced it.

## 1.0.0

### Major Changes

- b224f6e: Add `stale-base`, a CLI and GitHub Action that fail a branch built on an old base.
