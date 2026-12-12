# Shared CodeRabbit config

`base.yaml` is the review config every cteic repo uses. It reviews every PR once, stacked PRs included, and keeps the convention and security path instructions.

To save review quota, CodeRabbit reviews each PR once: when it opens, or when it leaves draft. A later push does not start another review, because `auto_incremental_review` is `false`. Comment `@coderabbitai review` on the PR to ask for one. Open agent PRs as drafts and mark them ready once the branch is final.

## No bot commits

Every commit on a cteic branch is authored by a person. `base.yaml` turns off each finishing touch that can push a commit or open a pull request: `autofix`, `fix_ci`, `resolve_merge_conflict`, `simplify` and `unit_tests`. CodeRabbit still reviews and suggests, and `@coderabbitai fix comments` stops working. It also sets `auto_approvals` off.

Triage rules live in the CodeRabbit web app, not in this file. A triage rule such as "Merge low-risk changes" can still push a commit or merge a pull request. Pause or delete those rules in [Triage settings](https://app.coderabbit.ai/triage/settings).

## No summary in PR descriptions

The author writes the PR description. `base.yaml` sets `high_level_summary` to `false`, so CodeRabbit does not add its "Summary by CodeRabbit" section. It still posts its walkthrough as a comment. Sections it added before this change stay until someone deletes them.

## What CodeRabbit supports

CodeRabbit has a central configuration feature. It does not fit foundry today, so this repo ships a drift check instead.

| Mechanism         | How it works                                                                                                                           | Why it does not fit                                                                                                                                         |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Central repo      | An org repo named exactly `coderabbit` holds a root `.coderabbit.yaml`. CodeRabbit applies it to every repo with no config of its own. | The repo must be named `coderabbit`, so it cannot be foundry. A repo that has its own `.coderabbit.yaml` ignores it, so a YAML file never extends the base. |
| TypeScript config | A repo's `.coderabbit.config.ts` can compose shared fragments with `includeRemote` and `mergeConfig`.                                  | The documented `includeRemote` examples read from the central `coderabbit` repo, not from foundry.                                                          |

Source: https://docs.coderabbit.ai/configuration/central-configuration

## Sync a repo from the base

Run this from foundry, pointing at a product repo's config:

```sh
node scripts/sync-coderabbit.mjs ../tonnta/.coderabbit.yaml
```

It rewrites the file from `base.yaml` and keeps what the repo put inside each named region (next section). It prints one of three results:

| Result      | Meaning                                             |
| ----------- | --------------------------------------------------- |
| `created`   | The repo had no config. It now has the base         |
| `updated`   | The base changed. Each region's repo lines are kept |
| `unchanged` | The file already matches the base                   |

`updated` also names any region the repo did not have yet, which it fills from the base, and any region the base no longer has, which it drops.

If the existing config has no markers, sync exits without modifying it. Run the command with a separate, nonexistent filename to create a starter config. Copy the local review settings into the appropriate regions, compare the effective settings and run the drift check before replacing the original. When converting the old anonymous region, compare `base_branches` too: add an explicit override if the repo should keep reviewing only `dev` and `main`.

Commit the result in the product repo with `chore(coderabbit): sync review config from foundry`.

## Repo-specific regions

Each region sits between `# BEGIN repo-specific <name>` and `# END repo-specific <name>`. A repo may put anything inside a region. Everything outside must match the base.

| Region              | Where                             | Base content            | Example repo content                             |
| ------------------- | --------------------------------- | ----------------------- | ------------------------------------------------ |
| `auto_review`       | Keys under `reviews.auto_review`  | `base_branches: ['.*']` | `base_branches: [dev, main]` to skip stacked PRs |
| `path_filters`      | Extra `reviews.path_filters` rows | Empty                   | `- '!apps/mobile/ios/**'`                        |
| `path_instructions` | Extra `path_instructions` items   | Empty                   | A `- path: 'apps/worker/**'` rule                |
| `reviews`           | Extra keys under `reviews`        | Empty                   | `pre_merge_checks:` with title rules             |
| `knowledge_base`    | Extra keys under `knowledge_base` | Empty                   | `code_guidelines:` pointing at `AGENTS.md`       |

Rules for a region:

1. Never repeat a key the base sets outside the region. YAML rejects a duplicate key. Example: `tools:` already exists, so a repo cannot add a second `tools:` in the `reviews` region.
2. Keep the region's indentation: four spaces in `auto_review`, `path_filters` and `path_instructions`, two in `reviews` and `knowledge_base`.
3. Once a repo has a region, the sync keeps its content, even when the base content changes. To take the base content again, delete the region's lines and resync.

A file with the original single `# BEGIN repo-specific (...)` marker still syncs. The sync reads it as the `path_instructions` region.

## Use the drift check

1. Create the repo's `.coderabbit.yaml` with the sync command above.
2. Put repo-specific settings inside the regions.
3. Run the check with Node 24, no install needed:

```sh
node path/to/foundry/scripts/check-coderabbit-drift.mjs .coderabbit.yaml path/to/foundry/coderabbit/base.yaml
```

It exits 0 when the file has every region of the base and matches the base outside them. It exits 1 and prints the first difference when it drifts. Example: changing `drafts: false` to `drafts: true` fails. Changing `base_branches` inside the `auto_review` region passes.

Example of an allowed addition:

<!-- prettier-ignore -->
```yaml
    # BEGIN repo-specific path_instructions (extra path_instructions items)
    - path: '**/*.sh'
      instructions: >-
        Flag unquoted variable expansions.
    # END repo-specific path_instructions
```

`pnpm test` runs the sync and drift check tests.

## Run the drift check in CI

`.github/workflows/coderabbit-config.yml` runs the same check on each pull request. Add this file to the repo as `.github/workflows/coderabbit-config.yml`, pinned to a foundry commit:

```yaml
name: CodeRabbit config
on:
  pull_request:
permissions: { contents: read }
jobs:
  coderabbit-config:
    uses: cteic/foundry/.github/workflows/coderabbit-config.yml@<foundry commit>
```

The check compares against `base.yaml` at that pinned commit. When the base changes, a repo fails the check only when it moves its pin, and fixes it by running the sync. A repo with no `.coderabbit.yaml` fails.
