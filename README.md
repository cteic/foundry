# foundry

Shared engineering foundation for cteic products. Every product repo extends it instead of copying setup.

| Layer              | What lives here                                                                                                                                                                                             |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dependency updates | Renovate preset (`default.json`)                                                                                                                                                                            |
| Configs            | Shared TypeScript, ESLint, Prettier, Vitest, Playwright and commitlint presets (`packages/`)                                                                                                                |
| Libraries          | Shared code products import at runtime, such as `@cteic/charts`, `@cteic/posthog`, `@cteic/ui`, `@cteic/go-wasm` and `@cteic/mcp-kit`                                                                       |
| Go                 | A golangci-lint baseline, the `go-policy` drift check and a Go module that dogfoods both (`go/`)                                                                                                            |
| CI                 | Reusable GitHub Actions workflows for code checks, dependency audit, secret scanning, visual regression, commit messages, coding tool credit, page speed, bundle size and build time (`.github/workflows/`) |

## Start a new product

[docs/product-playbook.md](docs/product-playbook.md) sets the quality bar every product ships with: Lighthouse 100, zero axe WCAG 2.2 AA violations, a page weight budget and an installable PWA. It lists what a new repo adopts in its first hour, and the techniques that reach the bar.

[docs/accessibility.md](docs/accessibility.md) is the accessibility standard for components: 18 rules that start from WCAG 2.2 AA, the Irish government design system and the UK Government Communications standards, and where a build checks each one.

[agents/design.md](agents/design.md) holds the design-system rules, and [docs/figma.md](docs/figma.md) sets up Figma: one Foundry library with each product as a brand of it.

A new marketing site starts from the template, which already meets the bar:

```sh
pnpm dlx degit cteic/foundry/templates/marketing-site my-site
```

## Config packages

Each package is published to npm under `@cteic`.

| Package                    | What it gives you                                                                                       |
| -------------------------- | ------------------------------------------------------------------------------------------------------- |
| `@cteic/tsconfig`          | Strict base: `strict`, `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`, `verbatimModuleSyntax` |
| `@cteic/eslint-config`     | Flat config with `enum`, `as`, non-null `!` and `any` banned as errors, plus a `boundary()` helper      |
| `@cteic/prettier-config`   | One format config with sorted, grouped imports, plus a shared ignore list for lockfiles                 |
| `@cteic/vitest-config`     | Node runner defaults, v8 coverage and an optional coverage floor                                        |
| `@cteic/playwright-config` | CI retries and reporters, screenshot defaults for visual regression, and a Gherkin (BDD) preset         |
| `@cteic/maestro-config`    | Mobile E2E flow conventions, a `maestro-check` CLI and a reusable CI workflow                           |
| `@cteic/commitlint-config` | Conventional Commits, with an optional list of allowed scopes                                           |
| `@cteic/lefthook-config`   | Git hooks: lint and format staged files before a commit, typecheck changed packages before a push       |

### `@cteic/tsconfig`

```json
{ "extends": "@cteic/tsconfig/base.json" }
```

Use `@cteic/tsconfig/react.json` for code that needs the DOM and JSX.

### `@cteic/eslint-config`

```js
import { createConfig } from '@cteic/eslint-config';

export default createConfig({ tsconfigRootDir: import.meta.dirname });
```

Add `boundary({ files, imports, globals, message })` to the array to keep a package free of given imports and globals.

The preset also enforces size and naming limits: 300 lines per file, 50 lines per function, 3 parameters, complexity 10, nesting 3, kebab-case file names, and `is`/`has`/`should` prefixes on booleans. [agents/clean-code.md](agents/clean-code.md) explains each one. List files that were already over a size limit when the repo adopted the preset, and split them over time:

```js
export default createConfig({
  tsconfigRootDir: import.meta.dirname,
  oversized: ['apps/web/src/lib/diary.ts'],
});
```

The size rules skip only the listed files. Every other rule still applies to them.

### `@cteic/prettier-config`

```js
// prettier.config.js
export { default } from '@cteic/prettier-config';
```

Imports are sorted by `@ianvs/prettier-plugin-sort-imports`, so adopting the preset reorders imports once.

#### Keep Prettier off lockfiles

The package also ships `prettierignore`, a list of generator-owned files. Point Prettier at it with `--ignore-path` and keep your repo's own `.prettierignore` as a second one:

```json
{
  "scripts": {
    "format": "prettier --write . --ignore-path node_modules/@cteic/prettier-config/prettierignore --ignore-path .prettierignore",
    "format:check": "prettier --check . --ignore-path node_modules/@cteic/prettier-config/prettierignore --ignore-path .prettierignore"
  }
}
```

Pass both paths. Prettier reads `.prettierignore` automatically only while no `--ignore-path` is given, so the first flag silently drops your local ignores unless you name the file again.

| Flag                                                               | Covers                                                                                                                                  |
| ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| `--ignore-path node_modules/@cteic/prettier-config/prettierignore` | Lockfiles: `pnpm-lock.yaml`, `package-lock.json`, `npm-shrinkwrap.json`, `yarn.lock`, `bun.lock`, `bun.lockb`, `deno.lock` and `*.lock` |
| `--ignore-path .prettierignore`                                    | Whatever is specific to the repo, such as `dist/`, `coverage/` and `LICENSE`                                                            |

Why it matters: a lockfile has one owner, the package manager. Prettier expands pnpm's inline `resolution: {integrity: sha512-...}` blocks across several lines and flips every quoted key to double quotes, then the next `pnpm install` rewrites them inline. Whichever ran last wins, and the churn hides the real dependency change. On this repo's 2,697-line lockfile Prettier produces a 2,761-line diff that re-resolves nothing.

Patterns resolve against the directory Prettier runs in, not the ignore file's directory, and a pattern with no slash matches at any depth, so a nested `apps/web/pnpm-lock.yaml` is covered too.

Adopting this in a repo whose lockfile Prettier has already reformatted takes one extra step: run the package manager's install once so it rewrites the lockfile in its native form, and commit that with the script change. Without it the next person to install produces the churn you just stopped generating.

`@cteic/lockfile-guard` checks both halves in CI, so a repo cannot drift back. See [Lockfile guard](#lockfile-guard).

### `@cteic/vitest-config`

```ts
import { createVitestConfig } from '@cteic/vitest-config';

export default createVitestConfig({
  coverageFloor: { statements: 50, branches: 80, functions: 65, lines: 50 },
});
```

### `@cteic/playwright-config`

```ts
import { createPlaywrightConfig } from '@cteic/playwright-config';

export default createPlaywrightConfig({
  testDir: './e2e',
  use: { baseURL: 'http://localhost:3000' },
});
```

`@cteic/playwright-config/a11y` fails a test on any axe violation of WCAG 2.2 AA or axe's best practices, with one line per rule and its first failing element. It needs `@axe-core/playwright` installed.

```ts
import { expectNoA11yViolations } from '@cteic/playwright-config/a11y';

test('home has no accessibility violations', async ({ page }) => {
  await page.goto('/');
  await expectNoA11yViolations(page);
});
```

`@cteic/playwright-config/bdd` generates tests from Gherkin features with `playwright-bdd`, on top of the same defaults. It reads `e2e/features/**/*.feature` and `e2e/steps/**/*.ts`, keeps screenshots in `e2e/__screenshots__`, and fails when a step has no definition. It needs `playwright-bdd` installed. Playwright runs the generated tests, so generate them first, every time the features change: `pnpm exec bddgen && pnpm exec playwright test`. Add `.features-gen/` to `.gitignore` and `.prettierignore`: `bddgen` rewrites it.

```ts
import { createPlaywrightBddConfig } from '@cteic/playwright-config/bdd';

export default createPlaywrightBddConfig({
  overrides: { use: { baseURL: 'http://localhost:3000' } },
});
```

### `@cteic/maestro-config`

The same Gherkin features drive mobile E2E. A Maestro flow names its feature file in its header, and `maestro-check` fails when the file is gone, the flow asserts no screen testID, or no tag says when CI runs it. [packages/maestro-config/README.md](packages/maestro-config/README.md) sets out the conventions and the reusable `maestro.yml` workflow.

```sh
maestro-check apps/mobile/.maestro --root .
```

### `@cteic/commitlint-config`

```js
import { createCommitlintConfig } from '@cteic/commitlint-config';

export default createCommitlintConfig({ scopes: ['web', 'worker', 'deps'] });
```

Both forms also reject a commit message that credits a coding tool, through the `no-tool-credit` rule: a co-author trailer that names a coding tool or its vendor, a tool session trailer such as `<Tool>-Session:`, a line that opens with `Generated with` or `Generated by`, and a tool session link. The rule reuses the pattern list from `@cteic/pr-clean`. A human co-author still passes.

### `@cteic/lefthook-config`

Local hooks that catch a failure before CI does. CI stays the authority: `git commit --no-verify` or `LEFTHOOK=0` skips them.

| Hook       | Runs                                                                                                              |
| ---------- | ----------------------------------------------------------------------------------------------------------------- |
| pre-commit | `eslint --fix`, then `prettier --write`, on staged files only, and re-stages the fixes. Never on `pnpm-lock.yaml` |
| pre-push   | `typecheck` in each package the push changes and each package that depends on one. Never the workspace root       |

On a one-package change in foundry, pre-commit takes about 1.6 seconds. Foundry's own pre-push builds every package first, so it takes 10 to 16 seconds. Its packages import each other's built output, and a checkout that was never built fails the typecheck otherwise.

```sh
pnpm add -D lefthook @cteic/lefthook-config
```

```yaml
# lefthook.yml
extends:
  - node_modules/@cteic/lefthook-config/lefthook.yml
```

The hooks run `eslint` and `prettier` from the repo, so both must be installed there. They are peer dependencies.

Add `"prepare": "lefthook install"` to the root `package.json`, so `pnpm install` installs the hooks. If the ESLint or Prettier config imports a workspace package that needs a build, build it in `prepare` too, as foundry does. Foundry skips that build when an install leaves the config packages out. It also skips `lefthook install` when `CI` is set: a CI job needs no hooks, and git refuses the install inside a job container.

The pre-push hook compares with `origin/HEAD`. A cloned repo has it. In a repo made with `git init`, run `git remote set-head origin -a` once. Add `lefthook: false` under `allowBuilds` in `pnpm-workspace.yaml`: the prepare script does the install, so lefthook's own install script never needs to run.

Git worktrees share one hooks folder. Once any worktree installs the hooks, every worktree runs them, including one on a branch that has no `lefthook.yml` yet.

## Libraries

### `@cteic/charts`

Dependency-free SVG charts. `@cteic/charts/core` turns data into SVG path strings with no React and no DOM. `@cteic/charts/react` wraps them in components: price, line, area, depth and sparkline charts. See [packages/charts/README.md](packages/charts/README.md).

### `@cteic/go-wasm`

A typed loader for Go programs compiled to WebAssembly, in the browser and in Node. It waits for the Go side to signal ready, fails loudly on a Go version mismatch, checks every value from Go with a type guard and maps Go errors to `GoCallError`. See [docs/go-wasm.md](docs/go-wasm.md) for when Go in WebAssembly is worth its size.

### `@cteic/mcp-kit`

Guard rails for MCP servers, with no runtime dependencies. A tool result's summary cannot carry third-party text, untrusted text comes back fenced, secrets never reach the audit log, a budget is reserved before the first `await`, and a repeated idempotency key never acts twice. [agents/mcp.md](agents/mcp.md) holds the rules. See [packages/mcp-kit/README.md](packages/mcp-kit/README.md).

### `@cteic/page-weight`

CLI that measures the gzipped HTML, CSS and JS of every page in a static build against a per-page budget. It meets the measure script contract of `bundle-size.yml`. See [packages/page-weight/README.md](packages/page-weight/README.md).

### `@cteic/site-check`

CLI that fails a static build on defects that hide a site from search engines and AI assistants. It checks head tags, link names, alt text and parent routes. It also checks `robots.txt`, the sitemap and `llms.txt`. See [packages/site-check/README.md](packages/site-check/README.md).

### `@cteic/posthog`

Privacy-first PostHog options for web (`@cteic/posthog/web`) and React Native (`@cteic/posthog/react-native`), plus path masking for pageviews and a typed `track` helper. Autocapture and session replay are off, and each app names its region. See [packages/posthog/README.md](packages/posthog/README.md).

### `@cteic/ui`

Accessible React primitives for web apps: `Button`, `Badge`, `Card`, `Field`, `CopyButton`, `MonoValue` and `Stack`. Styles ship as one plain CSS file driven by `--cteic-*` custom properties, with light and dark themes that meet WCAG AA contrast. No runtime dependencies beyond React 19. See [packages/ui/README.md](packages/ui/README.md).

## Install policy

Every repo sets the same pnpm install settings in `pnpm-workspace.yaml`. `pnpm install` and `pnpm add` then refuse releases younger than 3 days and install scripts nobody approved. `@cteic/install-policy` fails CI when a repo drifts from the baseline. See [docs/install-policy.md](docs/install-policy.md) for each setting, the attacks it stops, and how to approve a build script.

```sh
pnpm exec install-policy
```

## Go baseline

A Go module copies `go/.golangci.yml` and calls `go-checks.yml`. golangci-lint cannot inherit config from a package, so `go-policy` (`go/cmd/go-policy`) fails CI when a module drifts from the baseline, the same pattern as the install policy. [docs/go-baseline.md](docs/go-baseline.md) explains each linter and check. [agents/go.md](agents/go.md) holds the coding rules.

## Lockfile guard

A lockfile has one owner: the package manager. A formatter that rewrites it fights that owner, and whichever ran last wins, so a three-package bump arrives as a diff thousands of lines long with the real change buried inside. `@cteic/lockfile-guard` fails CI before that happens. See [packages/lockfile-guard/README.md](packages/lockfile-guard/README.md).

```sh
pnpm exec lockfile-guard
```

| Check       | Asks                                                                          |
| ----------- | ----------------------------------------------------------------------------- |
| `protected` | Is every lockfile covered by the ignore files the format scripts really read? |
| `native`    | Does a committed `pnpm-lock.yaml` already carry a formatter's fingerprints?   |

The second check is the one `format:check` cannot do. Once a lockfile has been reformatted and committed, Prettier is happy with it and reports nothing, while the next install still reverts the file.

## Use the Renovate preset

Add `renovate.json` to a repo:

```json
{
  "$schema": "https://docs.renovatebot.com/renovate-schema.json",
  "extends": ["github>cteic/foundry"]
}
```

The preset rolls out foundry releases faster than other updates. Renovate never merges: it opens PRs, and a person batches them into PRs of their own (see [No bot commits](#no-bot-commits)).

| Update                        | What Renovate does                                                        |
| ----------------------------- | ------------------------------------------------------------------------- |
| Any `@cteic/*` release        | One `foundry` PR, opened on any day, first in the queue, after 1 day      |
| React or Next.js major        | One PR that moves the framework and its types or companion packages       |
| Other minor and patch updates | One weekly `non-major dependencies` PR, after the usual 3-day release age |
| Go module minor and patch     | Same weekly group and 3-day release age, then `go mod tidy`               |
| `golang.org/x/*` (always 0.x) | One `golang.org/x` PR                                                     |
| Go `toolchain` directive      | One `go toolchain` PR. Renovate leaves the `go` directive alone           |
| GitHub Actions updates        | One `github actions` PR                                                   |
| Lockfile maintenance          | One weekly PR                                                             |
| Any major                     | Its own PR with the `major` label                                         |
| Security fix                  | Its own PR with the `security` label, opened at any time                  |

Every package ships its first release as 1.0.0, so a breaking change is always a major. On 0.x, Changesets records a breaking change as a minor bump, so treat a 0.x minor as breaking when you review it.

### Staged rollout

One app is the canary. It extends the canary preset after the default, so it takes each foundry release as soon as it publishes:

```json
{
  "$schema": "https://docs.renovatebot.com/renovate-schema.json",
  "extends": ["github>cteic/foundry", "github>cteic/foundry:canary"]
}
```

Every other app waits 1 day. Pick a canary with the widest test coverage, because its CI is the first check on every release.

### Stop a bad release

If a release breaks the canary, deprecate it on npm before the 1 day passes:

```sh
npm deprecate @cteic/eslint-config@1.4.0 "Broken: use 1.4.1"
```

Renovate does not upgrade an app to a deprecated version (`ignoreDeprecated` is on by default). Publish a fix, and apps move straight to it.

### No bot commits

Every commit on a cteic branch is authored by a person. Renovate's PRs are a notice, not a change to merge:

1. Renovate opens its PRs on its schedule. It never merges them (`automerge: false`).
2. A person gathers the open Renovate PRs in a repo into one branch, commits the updates as themselves, and opens one PR.
3. Once that PR merges, the person closes the Renovate PRs it replaced.

A repo that sets `automerge` in its own `renovate.json` breaks this rule. The preset test fails if any rule in `default.json` turns it back on.

## CI

`.github/workflows/checks.yml` is a reusable workflow that only checks code. It installs with pnpm, then runs the format check, lint, typecheck and tests, plus a front-end build when `build-command` is set. Inputs set the Node version, the pnpm version, the working directory and each command. An empty command skips its step. The workflow reads the repo and nothing else: it holds no secrets and never releases or publishes.

Set `rust: true` to add a job that runs `cargo fmt --check`, `cargo clippy` with warnings as errors, and `cargo test` in `rust-working-directory`. That job runs on macOS by default, because a Tauri app compiles there with no system packages and the checks cover the code that ships. For a Linux runner, set `rust-runner` and list the apt packages in `rust-linux-packages`. Call the workflow at a full commit SHA:

```yaml
jobs:
  checks:
    uses: cteic/foundry/.github/workflows/checks.yml@<commit sha>
    with:
      build-command: pnpm build
      rust: true
      rust-working-directory: apps/desktop/src-tauri
```

### Go checks

`.github/workflows/go-checks.yml` is the Go gate: `gofmt`, `go vet`, golangci-lint, `go test -race` with coverage, `go mod tidy -diff` and `govulncheck`, all at pinned versions. Optional inputs add the `go-policy` drift check and a WebAssembly build with raw and brotli size budgets. [docs/go-baseline.md](docs/go-baseline.md) lists the inputs.

```yaml
jobs:
  go:
    permissions:
      contents: read
    uses: cteic/foundry/.github/workflows/go-checks.yml@<commit sha>
    with:
      working-directory: .
```

### Pages deploy

`.github/workflows/pages-deploy.yml` builds the repo and deploys it to Cloudflare Pages, then outputs the deploy's URL. A pull request deploys a preview to a `pr-<number>` branch, and a push to the Pages project's production branch deploys production.

The workflow runs two jobs, so the Cloudflare token never shares a runner with repo code. The build job runs the install and build commands and holds no secret. The deploy job downloads the built folder, checks out nothing and runs only wrangler. Three things follow from that:

- A `functions` folder is compiled in the build job into `_worker.js` in the build folder. A build folder that already holds `_worker.js` is left alone.
- The deploy job does not read a `wrangler.toml` from the repo. Set bindings and compatibility flags on the Pages project.
- The default install command passes `--ignore-scripts`. Pass `install-command` when a dependency needs its install script.

On a pull request it also keeps one comment on the PR with the preview links, edited in place on every push:

| Deploy                                            | Link                                 |
| ------------------------------------------------- | ------------------------------------ |
| This pull request, updated on every push          | `https://pr-12.my-site.pages.dev`    |
| This push (`0123456` merged with the base branch) | `https://ab12cd34.my-site.pages.dev` |

Below the table are links to each path in `preview-paths`. Set `comment: false` to turn the comment off. The calling job must grant `pull-requests: write` either way, because the comment job is part of this workflow. A repo that deploys two Pages projects gets one comment for each. Chain `lighthouse.yml` after a preview:

```yaml
jobs:
  deploy:
    if: github.event_name == 'push' || github.event.pull_request.head.repo.full_name == github.repository
    permissions:
      contents: read
      pull-requests: write
    uses: cteic/foundry/.github/workflows/pages-deploy.yml@<commit sha>
    with:
      project-name: my-site
      preview-paths: / /pricing/
    secrets:
      cloudflare-api-token: ${{ secrets.CLOUDFLARE_API_TOKEN }}
      cloudflare-account-id: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
  lighthouse:
    if: github.event_name == 'pull_request'
    needs: deploy
    permissions:
      contents: read
      pull-requests: write
    uses: cteic/foundry/.github/workflows/lighthouse.yml@<commit sha>
    with:
      url: ${{ needs.deploy.outputs.url }}
```

A pull request from a fork has no secrets, so the `if` skips it.

### PR clean

`.github/workflows/pr-clean.yml` is a reusable workflow that fails a pull request which credits a coding tool. It runs [`@cteic/pr-clean`](packages/pr-clean/README.md) from the same foundry commit on the PR's commits and its body, so a caller pinned to a SHA gets matching rules with no install. It checks:

| Check           | Fails when                                                                                           |
| --------------- | ---------------------------------------------------------------------------------------------------- |
| Authors         | A commit's author or committer is not on the allowed list                                            |
| Credit          | A commit message, an added line or the PR body holds a co-author trailer or a credit line            |
| Em dash         | An added prose line, a commit message or the PR body holds an em dash                                |
| Claude settings | `.claude/settings.json` does not hold the baseline in [`claude/settings.json`](claude/settings.json) |
| Prose           | Opt-in. A changed sentence holds a filler word or a hedge, or runs over 25 words                     |
| Vale            | Opt-in. Vale finds an error-level alert on an added prose line                                       |

The workflow holds the default allowed authors: Pete Watters under both name forms, `GitHub <noreply@github.com>` for commits made in the browser, and the Dependabot, Renovate and GitHub Actions bots. It skips PRs opened by a bot and `dev` to `main` release PRs. The PR body reaches the script through an environment variable, never inlined into it.

Renovate commits pass in two ways. A PR that Renovate opens has a bot as its author, so the job skips it. A Renovate commit that lands on a person's branch, such as a rebase Renovate pushes, passes because `renovate[bot] <29139614+renovate[bot]@users.noreply.github.com>` is on the default list. Any other identity fails, including the owner's name with another email. `scripts/pr-clean-workflow.test.mjs` checks each case.

Add this caller as `.github/workflows/pr-clean.yml`. Trigger on `edited` as well, so a change to the PR body runs the check again:

```yaml
name: PR clean
on:
  pull_request:
    types: [opened, edited, synchronize, reopened]
permissions: { contents: read }
jobs:
  pr-clean:
    uses: cteic/foundry/.github/workflows/pr-clean.yml@<commit sha>
```

| Input             | Default | What it does                                                  |
| ----------------- | ------- | ------------------------------------------------------------- |
| `allow-authors`   | empty   | Extra allowed `Name <email>` identities, one per line         |
| `claude-settings` | `true`  | Fail when `.claude/settings.json` does not match the baseline |
| `prose`           | `false` | Fail filler, hedges and long sentences in changed prose       |
| `vale`            | `false` | Run Vale with the shared config on added prose lines          |

A repo's `.pr-clean.json` still applies: its `allowAuthors` add to the defaults, and its `ignore` globs skip files.

#### Prose

`prose: true` turns on the `prose` rule in [`@cteic/pr-clean`](packages/pr-clean/README.md#prose-rule). It reads only the sentences a PR changes, so old docs that break the rules do not block it. A repo can set `maxSentenceWords` or `proseFiles` in its `.pr-clean.json`.

```yaml
jobs:
  pr-clean:
    uses: cteic/foundry/.github/workflows/pr-clean.yml@<commit sha>
    with:
      prose: true
      vale: true
```

`vale: true` installs a pinned Vale release, checks its checksum, and runs `pr-clean-vale` with the shared config in [`packages/pr-clean/vale`](packages/pr-clean/vale/.vale.ini). The [pr-clean README](packages/pr-clean/README.md#which-tool-owns-which-rule) lists which tool owns each rule.

The same checks run before a push with `pnpm exec pr-clean --prose` and `pnpm exec pr-clean-vale`. For suggested rewrites of what it flags, run [`@cteic/prose-suggest`](packages/prose-suggest/README.md) on demand. That tool calls the Anthropic API, so it costs money and its output varies between runs. It is never a CI gate.

#### Claude Code settings baseline

[`claude/settings.json`](claude/settings.json) turns off the co-author trailer and the commit and PR credit lines that Claude Code adds:

```json
{ "includeCoAuthoredBy": false, "attribution": { "commit": "", "pr": "" } }
```

Merge these keys into each repo's `.claude/settings.json` and keep its other settings. Cloud and scheduled sessions read the repo's file, not your local one, so the repo's copy is the one that counts. If the repo ignores `.claude/`, allow the one file:

```gitignore
.claude/*
!.claude/settings.json
```

### Commit check

`.github/workflows/commit-check.yml` is a reusable workflow that fails a pull request when a commit message or the PR title is not a Conventional Commit, such as `feat(web): add the landing page`. It checks the title because a squash merge can turn it into the commit on `dev`. Release tooling reads these messages to pick the next version.

It runs commitlint with [`@cteic/commitlint-config`](#cteiccommitlint-config) from the same foundry commit. It installs nothing from the calling repo, so a Rust, Go or Python repo can use it too. It skips PRs opened by a bot and `dev` to `main` release PRs.

Add this caller as `.github/workflows/commit-check.yml`. Trigger on `edited` as well, so a change to the title runs the check again:

```yaml
name: Commit check
on:
  pull_request:
    types: [opened, edited, synchronize, reopened]
permissions: { contents: read }
jobs:
  commit-check:
    uses: cteic/foundry/.github/workflows/commit-check.yml@<commit sha>
    with:
      scopes: web worker deps
```

`scopes` lists the allowed scopes, separated by spaces, commas or new lines. Leave it out to allow any scope. Body lines can be any length, unlike in the preset. The check blocks a merge only once the branch ruleset requires `commit-check / Commit messages`.

### PR checks

`.github/workflows/pr-checks.yml` is a reusable workflow for the PR text and size. Both jobs skip PRs opened by a bot and `dev` to `main` release PRs from the same repo.

| Job            | Fails when                                                                                                           |
| -------------- | -------------------------------------------------------------------------------------------------------------------- |
| `Linked issue` | The PR body links no tracker issue                                                                                   |
| `PR size`      | The PR changes 500 or more lines, or 10 or more files, the limit in [agents/pr-standards.md](agents/pr-standards.md) |

A link is a line such as `Closes CTE-123` or `Refs CTE-123`, with any of the words `close`, `fix`, `resolve`, `complete`, `implement` or `refs`. A `Type: chore` line passes for work with no issue.

`PR size` runs [`@cteic/pr-size`](packages/pr-size/README.md) from the same foundry commit. It does not count lockfiles, snapshots, `dist/` or images, so a lockfile-only change counts as 0 lines. A `.pr-size.json` in the calling repo changes the limits. A PR over the limit passes only when an account in `size-approvers` added the `large-pr-approved` label. A label anyone else adds does not count. The caller must run on `labeled` and `unlabeled` so adding or removing the label re-runs the check, and must grant `issues: read` and `pull-requests: read` so the job can see who added it.

```yaml
name: PR checks
on:
  pull_request:
    types: [opened, edited, synchronize, reopened, labeled, unlabeled]
permissions: { contents: read, issues: read, pull-requests: read }
jobs:
  pr-checks:
    uses: cteic/foundry/.github/workflows/pr-checks.yml@<commit sha>
```

| Input                 | Default             | What it does                                      |
| --------------------- | ------------------- | ------------------------------------------------- |
| `issue-prefix`        | `CTE`               | Team key the link must use                        |
| `allow-type-tag`      | `true`              | Accept a `Type: chore` line instead of a link     |
| `size-override-label` | `large-pr-approved` | Label that lets a PR over the size limit pass     |
| `size-approvers`      | `pete-watters`      | Logins, one per line, whose override label counts |

The other PR rules live in their own workflows: [Commit check](#commit-check) checks the title, and [PR clean](#pr-clean) checks every commit author.

### PR screenshots

`.github/workflows/pr-screenshots.yml` is a reusable workflow that posts before and after screenshots, and GIFs of recorded flows, in one comment on each pull request. [agents/pr-standards.md](agents/pr-standards.md) requires them on every PR that changes UI.

1. The `UI files changed` job lists the PR's files. It skips the rest when no file matches `ui-paths`.
2. The `Capture` job runs `command` on the head commit, then on the base commit. The command writes PNG files and `webm`, `mp4` or `mov` videos to `$SCREENSHOTS_DIR`. Its token can only read.
3. ffmpeg turns each video into a GIF of at most 20 seconds, 8 frames a second and 640 pixels wide.
4. The `Publish` job pushes the images to the `pr-screenshots` branch, under `pr-<number>/<head sha>/before` and `after`. It never checks out PR code and never writes to `dev` or `main`.
5. One sticky comment shows a `Screen | Before | After` table. Images link as `https://github.com/<owner>/<repo>/blob/pr-screenshots/<path>?raw=true`, so they load for anyone who can read a private repo. Unchanged screens are listed by name only.

Files are paired by their path inside `$SCREENSHOTS_DIR`, so `home-dark.png` on the base commit pairs with `home-dark.png` on the head commit. Name each file after the screen and the colour scheme. PRs from forks and Dependabot PRs are skipped, because their token cannot write.

The caller grants `contents: write` for the branch and `pull-requests: write` for the comment. A ruleset that blocks creating or pushing to `pr-screenshots` stops the `Publish` job, so exclude that branch from it.

| Input                | Default                                                  | What it does                                                                    |
| -------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `command`            | required                                                 | Writes the images to `$SCREENSHOTS_DIR`. Runs from the repo root                |
| `ui-paths`           | `*.tsx *.jsx *.css *.scss *.html *.astro *.svelte *.vue` | File patterns that count as UI. A `*` also matches across folders               |
| `before`             | `run`                                                    | `run` the base commit, read committed `baselines`, or `none`                    |
| `baseline-directory` | empty                                                    | Committed baseline folder used when `before` is `baselines`. Only the head runs |
| `android-emulator`   | `false`                                                  | Runs `command` inside a booted Android emulator, with Java 17                   |
| `emulator-cores`     | `4`                                                      | CPU cores for the Android emulator                                              |
| `emulator-profile`   | `pixel_7`                                                | Device profile, which sets the screenshot size                                  |
| `emulator-ram-size`  | `4096M`                                                  | RAM for the Android emulator                                                    |
| `maestro`            | `false`                                                  | Installs the pinned Maestro CLI first                                           |
| `pnpm`               | `true`                                                   | Sets up pnpm from the head commit's `package.json`                              |
| `runner`             | `ubuntu-24.04`                                           | Runner image for the `Capture` job. Match the image the baselines were made on  |
| `timeout-minutes`    | `30`                                                     | Time limit for the `Capture` job                                                |

**Web.** Copy [`templates/pr-screenshots/web.yml`](templates/pr-screenshots/web.yml). It runs a Playwright config that writes into `$SCREENSHOTS_DIR` and records video for flow specs:

```ts
// e2e/screenshots.config.ts
// e2e/screenshots/home.spec.ts
import { defineConfig, test } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e/screenshots',
  outputDir: process.env.SCREENSHOTS_DIR,
  use: { baseURL: 'http://localhost:4173', video: 'on' },
  webServer: { command: 'pnpm build && pnpm preview --port 4173', port: 4173 },
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`home ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto('/');
    await page.screenshot({
      path: `${process.env.SCREENSHOTS_DIR}/home-${colorScheme}.png`,
      fullPage: true,
    });
  });
}
```

A repo that commits its Playwright visual baselines can set `before: baselines` and `baseline-directory` to that folder. The command then writes the head's images with the same relative paths, for example with `playwright test --update-snapshots=all` followed by a copy of the folder into `$SCREENSHOTS_DIR`.

**Expo.** Copy [`templates/pr-screenshots/expo.yml`](templates/pr-screenshots/expo.yml). It builds a release Android app and runs the Maestro flows in `.maestro/screenshots` from inside `$SCREENSHOTS_DIR`, so their files land there:

```yaml
appId: com.example.app
---
- launchApp
- takeScreenshot: home-light
- startRecording: sign-in
- tapOn: Sign in
- stopRecording
```

iOS is not covered: the job runs on Linux, and a macOS runner costs ten times as much. Check iOS by hand when a change is iOS-only.

**Desktop.** A native desktop app runs its own local capture script and attaches the images and GIF to the PR by hand. The rule in `agents/pr-standards.md` still applies.

### Repo templates

`templates/github/` holds two files every repo copies into `.github/`. Foundry uses the same files, and a test fails when its copies drift.

| File                       | What it does                                                                                                                   |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `CODEOWNERS`               | Makes the owner review every path. GitHub enforces it only when branch protection requires code owner review                   |
| `pull_request_template.md` | Opens every PR body with the `## Summary` and `## Linked issue` sections from [agents/pr-standards.md](agents/pr-standards.md) |

`--force` writes into an existing `.github/`. It keeps the other files there and replaces any `CODEOWNERS` or `pull_request_template.md` already present. Commit or back up both files first, so the command cannot lose uncommitted changes.

```sh
pnpm dlx degit cteic/foundry/templates/github .github --force
```

If the repo had its own `CODEOWNERS`, add its path rules back below the `*` line. GitHub applies the last rule that matches a path, so a path rule above `*` has no effect. Check `git diff .github/CODEOWNERS` before you commit. GitHub also reads `CODEOWNERS` from the repo root and `docs/`, but `.github/CODEOWNERS` takes precedence, so delete any copy left in those places.

### Workflow lint

`scripts/check-workflows.mjs` fails on three workflow mistakes. CI runs it in the checks job, after install. Run it on another repo with `node scripts/check-workflows.mjs <path>`.

| Rule                | Fails when                                                                                                                   |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `unpinned-action`   | A workflow under `.github/` or a `packages/*/action.yml` uses an action at a tag or a branch                                 |
| `missing-timeout`   | A job with `runs-on` has no `timeout-minutes`. A job that calls a reusable workflow is exempt                                |
| `broad-permissions` | Any level sets `write-all` or `read-all`, the workflow grants a write scope to every job, or a job has no token scope at all |

Pin each action to a full commit SHA, with the tag in a comment: `actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1`. A `docker://` image needs an `@sha256:` digest. The pin rule reads each file as YAML, so a `uses:` line inside a `run:` script is not mistaken for an action. `scripts/fixtures/workflows/` holds one workflow per rule that must fail, plus one that must pass.

CI also runs [zizmor](https://docs.zizmor.sh) on every workflow and fails on a medium or higher finding, such as an input spliced into a `run:` script. A reusable workflow passes each command input to the shell through `env`, never as `run: ${{ inputs.command }}`.

### Required checks

Branch protection requires one check for the CI jobs: the gate job. `ci.yml` ends with **CI passed**, and the reusable `checks.yml` ends with **Checks passed**, which a caller sees as `<caller job name> / Checks passed`. The gate fails when any job it waits on fails or is cancelled. A job skipped by its own condition does not fail it. Adding or renaming a job then needs no change to branch protection.

The gate replaces only the jobs it waits on. Checks from other workflows, such as `commit-check / Commit messages`, `pr-clean / PR clean` and `pr-checks / Linked issue`, stay required on their own.

The reusable `checks.yml` installs with `pnpm install --frozen-lockfile --ignore-scripts` by default. A repo whose install needs a lifecycle script sets `install-command`.

### Decision records

`.github/workflows/decision-records.yml` is a reusable workflow that checks a repo's RFCs in `docs/rfcs/` and its ADRs (architecture decision records) in `docs/adr/`. [docs/decision-records.md](docs/decision-records.md) is the standard it checks. It runs [`@cteic/decision-records`](packages/decision-records/README.md) from the same foundry commit, so nothing installs.

| Check   | Reports                                                                                                                                                                  |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Folder  | `docs/adr/` is missing or holds no record                                                                                                                                |
| Names   | A record is not named `NNNN-short-title.md`, or two share a number                                                                                                       |
| Status  | A record has no `Status:` line, or a value the standard does not allow                                                                                                   |
| History | The pull request edits, renames or deletes an ADR that was accepted, rejected or superseded. Changing only the status from `accepted` to `superseded by NNNN` is allowed |

A finding is a warning and the job passes, unless the caller sets `strict: true`. Add this caller as `.github/workflows/decision-records.yml`:

```yaml
name: Decision records
on:
  pull_request:
permissions: { contents: read }
jobs:
  decision-records:
    uses: cteic/foundry/.github/workflows/decision-records.yml@<commit sha>
```

| Input     | Default     | What it does               |
| --------- | ----------- | -------------------------- |
| `strict`  | `false`     | Fail the job on a finding  |
| `adr-dir` | `docs/adr`  | Folder that holds the ADRs |
| `rfc-dir` | `docs/rfcs` | Folder that holds the RFCs |

### Audit

`.github/workflows/audit.yml` is a reusable workflow that runs `pnpm audit --prod --audit-level high`. It reads the lockfile, so nothing installs. A high or critical advisory in a production dependency fails the job.

A failed run on a schedule or a manual dispatch opens an issue titled `Dependency audit failed`. If that issue is already open, the run comments on it instead. Nobody watches a scheduled run, so the issue is how its failure gets seen. A failed pull request run opens no issue, because the PR already shows it.

Add this caller as `.github/workflows/audit.yml`. Run it on pull requests and once a week:

```yaml
name: Audit
on:
  pull_request:
  schedule:
    - cron: '17 6 * * 1'
  workflow_dispatch:
permissions: { contents: read }
jobs:
  audit:
    permissions:
      contents: read
      issues: write
    uses: cteic/foundry/.github/workflows/audit.yml@<commit sha>
```

| Input               | Default                                | What it does                                                    |
| ------------------- | -------------------------------------- | --------------------------------------------------------------- |
| `working-directory` | `.`                                    | Directory that holds `package.json` and `pnpm-lock.yaml`        |
| `audit-command`     | `pnpm audit --prod --audit-level high` | The audit to run                                                |
| `open-issue`        | `true`                                 | Open or update an issue when a scheduled or manual run fails    |
| `issue-title`       | `Dependency audit failed`              | Title of that issue. A run comments on an open issue this title |

To prove the issue path in this repo, run `Audit (self)` by hand with `force-failure` ticked: `gh workflow run audit-self.yml -f force-failure=true`.

### Secret scan

`.github/workflows/secrets.yml` is a reusable workflow that runs [gitleaks](https://github.com/gitleaks/gitleaks) 8.30.1. It downloads the release archive and checks its SHA-256 before it runs, so no third-party action and no licence key is needed. On a pull request it scans only the PR's commits, so an old finding on the base branch cannot fail a new PR. On any other event it scans the whole history.

```yaml
name: Secret scan
on:
  pull_request:
permissions: { contents: read }
jobs:
  secrets:
    uses: cteic/foundry/.github/workflows/secrets.yml@<commit sha>
```

Set `config` to the path of a gitleaks config to change the rules. Without it, gitleaks uses its default rules and reads `.gitleaks.toml` when the repo has one. A `.gitleaks.toml` replaces the default rules, so one that only adds an allowlist turns detection off. Start it with `[extend]` and `useDefault = true` to keep the defaults.

The scan reads each merge commit as the difference from a clean merge of its parents, so a secret added while resolving a conflict fails the check.

### Visual regression

`.github/workflows/visual-regression.yml` is a reusable workflow that compares Playwright screenshots with the committed baselines. It runs in the Playwright Docker image the caller pins by digest, so a baseline renders the same on every run. Use the image whose version matches `@playwright/test` in the repo.

| Event                                   | What happens                                                                                                   |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Screenshots match                       | The job passes                                                                                                 |
| Screenshots differ                      | The job fails, uploads the `visual-regression-report` artifact and keeps one PR comment that says what to do   |
| The PR has the `update-snapshots` label | The job writes new baselines, removes the label and commits them as the owner. The push runs every check again |

The baseline commit has no `[skip ci]`, so the new baselines go through the same checks as any other commit. It commits only files that match `snapshot-pattern`, and refuses anything else in the archive. A PR from a fork never updates baselines.

A push made with the default `GITHUB_TOKEN` starts no workflow, so the label flow needs its own token. Use a fine-grained personal access token with contents write on the repo. Store it as a repo secret and pass it as `snapshots-token`. Do not store a GitHub App installation token: it expires after one hour, so the push would fail after the label is gone.

```yaml
name: Visual regression
on:
  pull_request:
    types: [opened, synchronize, reopened, labeled]
permissions: { contents: read }
jobs:
  visual:
    permissions:
      contents: read
      pull-requests: write
    uses: cteic/foundry/.github/workflows/visual-regression.yml@<commit sha>
    with:
      image: mcr.microsoft.com/playwright:v1.65.0-noble@sha256:9beb546099e11f52d62e505537914870e01a67e0e6b00ae41da4775324e73dbe
    secrets:
      snapshots-token: ${{ secrets.SNAPSHOTS_TOKEN }}
```

| Input               | Default                                        | What it does                                        |
| ------------------- | ---------------------------------------------- | --------------------------------------------------- |
| `image`             | required                                       | Playwright image, pinned by digest                  |
| `working-directory` | `.`                                            | Where the commands run                              |
| `test-command`      | `pnpm exec playwright test`                    | Compares the screenshots                            |
| `update-command`    | `pnpm exec playwright test --update-snapshots` | Writes new baselines                                |
| `snapshot-pattern`  | `-snapshots/[^/]+\.png$`                       | Paths the label flow may commit                     |
| `report-path`       | `playwright-report`                            | HTML report folder uploaded when screenshots differ |
| `owner-name`        | `Pete Watters`                                 | Author and committer of the baseline commit         |
| `owner-email`       | the owner's GitHub noreply address             | Must be on the [PR clean](#pr-clean) allowed list   |

`snapshot-pattern` matches paths relative to `working-directory`. The label flow never unpacks a path with a `.git` part, whatever the pattern.

The shared `@cteic/playwright-config` preset uses the blob reporter in CI, which writes no HTML report. Add an HTML reporter that writes to `report-path`, as `fixtures/visual/playwright.config.ts` does, or the report artifact is empty.

`fixtures/visual` is the fixture this repo runs the workflow on.

### Measurement workflows

Three more reusable workflows measure a pull request and keep one comment up to date with the result. The budgets, the Lighthouse config and the measure script stay in the calling repo.

| Workflow          | What it does                                                                   |
| ----------------- | ------------------------------------------------------------------------------ |
| `lighthouse.yml`  | Runs Lighthouse CI against a deployed preview and checks the repo's assertions |
| `bundle-size.yml` | Builds, runs the repo's measure script and shows the change against the base   |
| `build-bench.yml` | Times a cold and a cached build against the base. A report, never a failure    |

```yaml
jobs:
  bundle-size:
    permissions:
      contents: read
      pull-requests: write
    uses: cteic/foundry/.github/workflows/bundle-size.yml@<commit sha>
    with:
      build-dir: apps/web/dist
```

The calling job needs `contents: read` and `pull-requests: write`. No secret is needed. Set a budget only from a measured baseline: the median of at least five runs, with the machine and the command recorded. [docs/measurement.md](docs/measurement.md) has the caller snippet, the inputs and the script contract for each workflow.

### Release please

`.github/workflows/release-please.yml` is a reusable workflow that versions a product from its Conventional Commits, with [release-please](https://github.com/googleapis/release-please). It is for a repo where `dev` is the integration branch and `main` is production. A package published to npm uses Changesets instead, as this repo does.

| Push to | What it does                                                                      |
| ------- | --------------------------------------------------------------------------------- |
| `dev`   | Opens or updates one release PR into `dev`, with the next version and changelog   |
| `main`  | Tags the version and publishes the GitHub release, once the release PR is on main |

To release, merge the release PR into `dev`, then merge `dev` into `main`. Until that version is tagged, later pushes to `dev` do not open another release PR. A hotfix that reaches `main` first tags nothing. The workflow never deploys.

The tag points at the release PR's merge commit, so it matches the changelog. A hotfix that exists only on `main` is not in that tag: merge it back into `dev` and it ships in the next version.

One run at a time covers both branches. GitHub keeps one waiting run for that lock, so a push to `dev` can cancel a waiting `main` run. The version then stays untagged and no new release PR opens. Run the cancelled `main` run again to tag it.

```yaml
name: Release please
on:
  push:
    branches: [dev, main]
permissions: { contents: read }
jobs:
  release:
    uses: cteic/foundry/.github/workflows/release-please.yml@<commit sha>
    secrets:
      release-token: ${{ secrets.RELEASE_TOKEN }}
```

The repo also needs:

1. A `release-please-config.json` and a `.release-please-manifest.json`. Set `pull-request-header` and `pull-request-footer`, because the default text fails `pr-clean.yml`.
2. `CHANGELOG.md` in `.prettierignore`. Release-please writes `*` bullets, which Prettier rejects.
3. A person's fine-grained token as `RELEASE_TOKEN`, with read and write on contents, pull requests and issues. CI does not run normally on a PR opened with the default token, and a bot would author the commits.

Squash merge PRs into `dev` for a clean changelog. With merge commits, release-please reads both the commit and the PR title that GitHub copies into the merge commit, so a change can appear twice. The version is right either way.

### Toolchain benchmarks

`pnpm bench:toolchain` times an app's format check, lint, typecheck, tests and build with every cache cleared, and records the result in `benchmarks/results`. [benchmarks/README.md](benchmarks/README.md) compares each app's baseline with its latest run. [docs/toolchain-benchmarks.md](docs/toolchain-benchmarks.md) has the method and the rules for a fair comparison.

## Working with coding agents

[docs/working-with-agents.md](docs/working-with-agents.md) teaches the habits for working with coding agents: twelve rules, each with a real case from a cteic repo and an exercise, plus a repo setup checklist and a 90-minute team session. The rules agents themselves follow live in [agents/](agents/README.md).

## Release

1. Add a changeset with your change: `pnpm changeset`. CI fails a PR that changes a package without one. For a change that ships nothing, such as a test, add an empty one: `pnpm changeset --empty`. Renovate PRs are exempt, so their bumps ship with the next release.
2. On every push to `dev`, the `Release` workflow opens or updates a `chore: version packages` PR into `dev`. Merge it to bump versions and changelogs.
3. Merge `dev` into `main`. The `Release` workflow publishes any version not yet on npm with trusted publishing and pushes the tags.

The first publish needs owner setup on npm: see [docs/publishing.md](docs/publishing.md).

## Licence

Copyright (c) 2026 Pete Watters. Licensed under the MIT License. See LICENSE.

Versions published before this change stay under the licence they were published with (AGPL-3.0-only).

## Branches

`dev` is the default and integration branch. `main` is production.
