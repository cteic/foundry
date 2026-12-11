# @cteic/maestro-config

How cteic projects write and run [Maestro](https://maestro.mobile.dev) flows, and a `maestro-check` CLI that enforces it. It uses only Node built-ins and has no runtime dependencies.

```text
checkout.yaml: [feature-exists] Source feature apps/mobile/src/checkout/checkout.feature does not exist. Fix the path or remove the line.
order-history.yaml: [screen-assertion] Assert at least one screen-level testID (id: 'screen-...'). Copy changes break text matches, and a screen that throws renders no testID.
maestro-check: 3 of 5 flows pass.
```

## How we test with BDD

One Gherkin `.feature` file states the behaviour. Each layer automates it in its own runner:

| Layer           | Runner                                                               | Reads the `.feature`?                        |
| --------------- | -------------------------------------------------------------------- | -------------------------------------------- |
| Logic and hooks | Vitest with `@amiceli/vitest-cucumber`                               | Yes, step by step                            |
| Web E2E         | Playwright with `playwright-bdd`, via `@cteic/playwright-config/bdd` | Yes, tests are generated from it             |
| Mobile E2E      | Maestro, checked by this package                                     | No: the flow names its feature in its header |

Maestro cannot execute Gherkin, so a flow mirrors its scenarios and names the feature file. `maestro-check` fails when that file is missing, so the link cannot rot.

## Flow conventions

A flow that follows every rule:

```yaml
# Maestro E2E: cart tab to checkout
# Source feature: apps/mobile/src/cart/cart.feature
#                 packages/features/src/checkout/checkout.feature
#
# Guards: "Check out" opens payment for the items in the cart.
# Preconditions: a saved team ID, and the API stub running.

appId: com.example.app
tags:
  - pr
---
- launchApp
- tapOn:
    text: 'Cart, tab.*'
- extendedWaitUntil:
    visible:
      id: 'screen-cart'
    timeout: 20000
```

| Rule               | What `maestro-check` requires                                                                           | Why                                                                               |
| ------------------ | ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `app-id`           | `appId` in the config section                                                                           | Maestro needs it to target the app                                                |
| `header`           | A comment block at the top that says what the flow guards                                               | A failure in CI then says what broke                                              |
| `source-feature`   | A `# Source feature: <path>` line. A flow tagged `smoke` is exempt                                      | Ties the flow to the Gherkin scenario it automates                                |
| `feature-exists`   | Every listed feature file exists, relative to `--root`                                                  | Catches a renamed or deleted feature                                              |
| `screen-assertion` | `assertVisible`, or `extendedWaitUntil` with `visible`, on a screen-level testID, `id: 'screen-<name>'` | Copy changes break text matches, and a screen that throws renders no testID       |
| `run-tag`          | At least one of the tags `pr`, `nightly` or `release`                                                   | CI picks flows by tag, so moving a flow to release-only runs is a one-word change |

Other practices the checker does not enforce:

- Keep flows in `.maestro/` at the repo root, named after their feature.
- Give every screen's root view a `testID` of `screen-<name>`, and keep it on error and loading states too.
- Wait with `extendedWaitUntil` and a timeout. Data loads asynchronously, and a bare `assertVisible` races it.
- Never call a live third-party API from CI. Build the app against a local stub that serves recorded responses.
- Run against a release build in CI, so no bundler is needed and the run matches what users get.

## Install

```sh
pnpm add --save-dev @cteic/maestro-config
```

Needs Node 24 or later.

## Usage

```sh
maestro-check                       # checks .maestro/ against the current folder
maestro-check apps/mobile/.maestro  # flows elsewhere, feature paths still from the current folder
```

Feature paths start at the current folder. Pass `--root <dir>` when they start somewhere else.

`config.yaml` in the flows folder is Maestro's workspace config, so it is skipped. Exit codes: 0 pass, 1 a flow breaks a rule, 2 usage error.

## Run flows in CI

`cteic/foundry/.github/workflows/maestro.yml` is a reusable workflow. It runs `maestro-check` from the same foundry commit, builds a release app, boots an iOS simulator or Android emulator, starts your services and runs the flows that carry the tags you pass. It needs no npm install of this package.

```yaml
jobs:
  maestro-ios:
    uses: cteic/foundry/.github/workflows/maestro.yml@<sha>
    with:
      platform: ios
      app-directory: apps/mobile
      app-id: com.example.app
      include-tags: pr
      build-env: |
        EXPO_PUBLIC_API_URL=http://localhost:8787
      services-command: pnpm dev:stub
      services-ready-url: http://localhost:8787/health
```

The workflow's inputs are documented in the file itself.

On iOS, Maestro's simulator driver sometimes stops, and every flow after that fails with `DeviceUnreachableException`. When nothing else failed, the workflow runs the flows once more, adds a warning to the run and keeps the first attempt's logs in `first-attempt` in the artifact. A failed assertion never triggers a second run. The simulator and your services keep running between the two attempts, so start each flow from a clean state, for example with `launchApp` and `clearState: true`.
