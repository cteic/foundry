# @cteic/install-policy

## 1.2.0

### Minor Changes

- 65249be: Fail when `pnpm-lock.yaml` is missing. Without a lockfile, a Renovate pin picks the newest version in range instead of the installed one, and the shared preset now merges pins on its own.

## 1.1.0

### Minor Changes

- 00d3519: Fail a `pnpm-lock.yaml` with more than one YAML document, and a missing `renovate.json` or one that does not extend `github>cteic/foundry`.

## 1.0.1

### Patch Changes

- 6b83b57: Relicense from AGPL-3.0-only to MIT. Earlier versions keep the licence they were published with.

## 1.0.0

### Major Changes

- 3debe20: Add `@cteic/install-policy`: a CLI that fails CI when a repo's pnpm install settings drift from the supply-chain baseline in `docs/install-policy.md`.
