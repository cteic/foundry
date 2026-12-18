# @cteic/pr-clean

## 1.2.0

### Minor Changes

- 3429ca2: Add the opt-in `prose` rule. It fails filler words, hedges, sentences over 25 words and a dense run of soft tells. It reads changed prose, commit message bodies and the PR body. Turn it on with `--prose`, `"prose": true` or the reusable workflow's `prose` input. Existing callers see no change.
- 16d628a: Add `pr-clean-vale`, which runs Vale with a shared config on the prose lines a branch adds. The package ships the config and the write-good, alex and AISpeak styles. The reusable workflow runs it with the `vale` input. Existing callers see no change.

## 1.1.1

### Patch Changes

- 6b83b57: Relicense from AGPL-3.0-only to MIT. Earlier versions keep the licence they were published with.

## 1.1.0

### Minor Changes

- 1edbe87: Add the opt-in `claude-settings` rule. With `--claude-settings` or `"claudeSettings": true`, pr-clean fails when `.claude/settings.json` is missing or does not set `includeCoAuthoredBy` to `false` and `attribution.commit` and `attribution.pr` to `""`. Export the baseline as `claudeSettingsBaseline`. Add CodeRabbit to the known coding tool names.

## 1.0.1

### Patch Changes

- edf5d2b: Publish from CI with npm provenance, so each version links to the build that produced it.

## 1.0.0

### Major Changes

- 98f9ac6: Add `pr-clean`, a CLI that checks a branch for wrong authorship, tool credit lines and em dashes before review.
