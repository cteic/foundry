# @cteic/maestro-config

## 1.0.0

### Major Changes

- 094741e: Add `@cteic/maestro-config`, the conventions for Maestro mobile E2E flows and a `maestro-check` CLI that enforces them. Each flow must declare `appId`, open with a header that says what it guards, name an existing Gherkin feature (smoke flows are exempt), assert a screen-level testID, and carry a `pr`, `nightly` or `release` tag so CI knows when to run it. The reusable `.github/workflows/maestro.yml` workflow runs the check, then the flows on an iOS simulator or Android emulator. When Maestro's iOS driver stops and nothing else failed, the workflow runs the flows once more.
