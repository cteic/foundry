# PR standards for agents

Follow these rules to open a PR in any cteic repo. A repo's own instruction file links this file and must not contradict it. If a repo rule conflicts, follow this file and name the conflicting rule in the PR, so it can be removed.

## Open a PR in 9 steps

1. Fetch and fast-forward: `git fetch origin && git status -sb`. Use `git pull --ff-only`. If it refuses, stop and report.
2. Branch off the repo's integration branch (`origin/HEAD`, usually `dev`). Name it `feat/*`, `fix/*`, `chore/*`, `docs/*` or `ci/*`.
3. Check the size (next section). Split before opening if it is too large.
4. Run the quality gate (below). Fix failures. Do not open a PR on red.
5. Check authorship: `git log origin/dev..HEAD --format='%an <%ae>'` prints only `Pete Watters <2938440+pete-watters@users.noreply.github.com>`.
6. Open the PR with a title and body in the formats below. A PR that changes UI carries screenshots.
7. Assign it: `gh pr edit <N> --add-assignee pete-watters`.
8. Post the status comment (format below).
9. Do not merge. Ask Pete.

## Size limits

Measure the branch against its base, not just staged changes:

```sh
base=$(git merge-base HEAD "origin/${BASE:-dev}")
git diff --stat "$base"..HEAD | tail -1
```

| Verdict             | Files         | Lines          |
| ------------------- | ------------- | -------------- |
| Ideal               | fewer than 5  | fewer than 300 |
| Acceptable          | fewer than 10 | fewer than 500 |
| Too large, split it | 10 or more    | 500 or more    |

Do not count generated files: `*.lock`, `dist/`, snapshots. Count the diff a human reviews.

### A huge lockfile diff is formatting churn, not a dependency change

A three-package bump does not produce a 10,000-line lockfile diff. That size means a formatter and the package manager are fighting over the file. Prettier expands pnpm's inline `resolution: {integrity: sha512-...}` blocks across several lines and flips quoted keys to double quotes; the next `pnpm install` rewrites them inline. Whichever ran last wins.

Do not read the diff to tell them apart. Strip what a formatter changes, on both sides: quotes, braces, commas, colons and line breaks. What is left is every token in order: each package and snapshot key, each integrity hash, and each dependency link under `importers` and `snapshots`. Formatting alone changes none of them:

```sh
base=$(git merge-base HEAD "origin/${BASE:-dev}")
for ref in "$base" HEAD; do
  git show "$ref:pnpm-lock.yaml" | tr "\"'{},:" '      ' | tr -s '[:space:]' '\n' > "/tmp/lock-tokens-$ref.txt"
done
diff "/tmp/lock-tokens-$base.txt" /tmp/lock-tokens-HEAD.txt
```

Do not compare counts or keys alone. Replacing `react@19.3.1` with `preact@19.3.1` leaves every count the same. Moving an importer from `zod@3.24.0` to `zod@3.25.0`, when both are already in the lockfile, leaves every key and hash the same. Only the token diff shows both.

| Token diff        | Verdict                                                                                                 |
| ----------------- | ------------------------------------------------------------------------------------------------------- |
| Empty             | Formatting churn. No package or link was added, dropped, re-versioned or re-resolved. Fix the cause     |
| A few lines       | A real dependency change of that size. Find those tokens in the lockfile diff and review those packages |
| Hundreds of lines | A real re-resolution. Expected after a lockfile version or registry change                              |

Fix the cause, do not re-run the formatter. Add the shared ignore list to the repo's format scripts, then run the install once so the package manager rewrites the lockfile in its native form, and commit both together:

```sh
prettier --check . --ignore-path node_modules/@cteic/prettier-config/prettierignore --ignore-path .prettierignore --ignore-path .gitignore
```

Pass every `--ignore-path` flag the repo needs. Prettier reads `.gitignore` and `.prettierignore` automatically only while no `--ignore-path` is given, so an explicit list replaces both. Keep `--ignore-path .gitignore` when the repo has one, or Prettier checks and rewrites the generated files it lists. Drop a flag only when that file does not exist. See the `@cteic/prettier-config` section of foundry's README.

Do not work any of this out by hand. `lockfile-guard` answers both questions in milliseconds, prints the exact script line to paste, and exits 1 when the repo is at risk. Run it before you touch the lockfile: `pnpm exec lockfile-guard` where the repo installs `@cteic/lockfile-guard`, and `pnpm dlx @cteic/lockfile-guard` where it does not.

If the PR is too large, propose a split and confirm it with Pete before you open anything. Group by concern: refactor, feature, test, config. Open the prep or refactor PR first. Merge small PRs fast so the base does not move under you.

### Worked example: splitting an oversized PR

A branch adds CSV export. The diff is 14 files and 820 lines, so it is too large.

| PR                                               | Concern                   | Files | Lines | Base        |
| ------------------------------------------------ | ------------------------- | ----- | ----- | ----------- |
| 1. `refactor(api): extract report query builder` | Prep, no behaviour change | 3     | 140   | `dev`       |
| 2. `feat(api): add CSV export endpoint`          | Feature plus its tests    | 4     | 260   | PR 1 branch |
| 3. `feat(web): add export button`                | UI plus visual baselines  | 5     | 210   | PR 2 branch |
| 4. `chore(config): add export feature flag`      | Config                    | 2     | 40    | `dev`       |

Each PR is ideal or acceptable. PR 4 has no dependency, so it merges first. After PR 1 merges, retarget PR 2 to `dev`, and so on down the stack. Before each merge, check `git diff dev..branch` to confirm a stale branch does not revert merged work.

### Stacked PRs

Stacked PRs are allowed in every repo. In the example above, PR 2 branches off PR 1, so its review can start before PR 1 merges.

1. Merge bottom-up: the PR whose base is the integration branch goes first.
2. Each PR merges into the integration branch, never into another feature branch.
3. After each merge, check the next PR's base: `gh api repos/<owner>/<repo>/pulls/<N> --jq .base.ref`.
4. If it names a feature branch, retarget it: `gh pr edit <N> --base dev`.
5. Never merge a PR whose base is a feature branch.

The check prevents lost work: a PR merged into its parent feature branch never reaches the integration branch once that parent has merged.

## Quality gate

Detect the package manager from the lockfile. Run only the scripts the repo defines, in this order:

| Step | Check                      |
| ---- | -------------------------- |
| 1    | format                     |
| 2    | lint                       |
| 3    | typecheck (`tsc --noEmit`) |
| 4    | test                       |
| 5    | build                      |

Example: `pnpm run --if-present format && pnpm run --if-present lint`. Do not report done until all pass. If a step cannot run locally (a symlinked `node_modules` worktree where the bundler fails), grep your own diff for forbidden patterns (`any`, `as` casts, `console.*`, debug leftovers), then name the step you skipped in the Verification section.

Before review, run the formatter and `lint --fix`, then re-read the diff.

## Title

Conventional Commits with a scope. Imperative mood. No trailing period.

| Good                             | Bad                    |
| -------------------------------- | ---------------------- |
| `feat(web): add export button`   | `Added export button.` |
| `fix(worker): retry on 429`      | `fix: stuff`           |
| `docs(agents): add PR standards` | `Docs update`          |

Use `feat`, `fix`, `chore`, `docs`, `ci`, `refactor` or `test`. Match the repo's log if it differs.

## Body

Two sections. Nothing else, and no "Test Plan" unless a person wrote it.

```markdown
## Summary

- Add CSV export endpoint for reports
- Reuse the shared query builder so filters match the table

## Linked issue

Closes CTE-123
```

| Link             | Effect                                               |
| ---------------- | ---------------------------------------------------- |
| `Closes CTE-123` | Closes the issue on merge                            |
| `Refs CTE-123`   | Links without closing                                |
| `Closes #45`     | Only in repos that still track work in GitHub Issues |
| `Type: chore`    | Work with no issue                                   |

The issue ID uses team key `CTE`. The magic word must sit in the PR title or description. In a comment it does nothing.

## Screenshots

A PR that changes UI shows every changed screen before and after. Show light and dark where the product has both. When behaviour changes, such as a flow, an animation or an interaction, add a GIF of it.

| Repo               | Where the images come from                                                                                           |
| ------------------ | -------------------------------------------------------------------------------------------------------------------- |
| Web                | The PR screenshots workflow posts them in one PR comment. See [PR screenshots](../README.md#pr-screenshots)          |
| Expo               | The same workflow, on an Android emulator. For an iOS-only change, attach a simulator capture to the PR body by hand |
| Native desktop app | Run the app's local capture script and attach the images and GIF to the PR body                                      |

Example: a PR restyles the settings screen and adds a slide-in panel. The comment shows `settings-light.png` and `settings-dark.png` before and after, and `settings-panel.gif` of the panel opening.

A PR with no UI change says so in its Summary: `- No UI change`. Do not ask for review on a UI change until its screenshots are on the PR. Where the repo has no workflow yet, attach them by hand.

## Status comment

Post this right after you open the PR. Start with `@pete-watters`.

```markdown
@pete-watters

**Shipped**

- CSV export endpoint and tests

**Pending**

- Decision: keep the 10,000 row cap?

**Verification**

- format, lint, typecheck, test, build pass
- Manual: set `EXPORT_BUCKET` in the preview environment
```

| Section      | Holds                                                                                                                   |
| ------------ | ----------------------------------------------------------------------------------------------------------------------- |
| Shipped      | What landed in this PR                                                                                                  |
| Pending      | Decisions, blockers, open questions. Write "None" if empty                                                              |
| Verification | What passed, which step you skipped and why, any manual step Pete must take (env vars, signups, smoke URLs, migrations) |

Open decisions, open questions and unverified notes go in the status comment or a Linear issue, never in repo files. The one exception is a record under `docs/adr/` or `docs/rfcs/`: see [decision-records.md](decision-records.md). A README describes the repo as it is. Example: "Decision: create a central config repo?" belongs in a Linear issue, not in `README.md`.

## Tests

| Change                   | Required test                                                                                           | Example                                                              |
| ------------------------ | ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| New feature or user flow | At least one test of observable behaviour. Use `.feature` plus step definitions where the repo uses BDD | A user clicks Export and receives a CSV with the filtered rows       |
| Bug fix                  | A regression test that fails without the fix                                                            | Run it on the base branch first and watch it fail, then fix          |
| UI change                | Update the visual baselines and add screenshots. See [Screenshots](#screenshots)                        | Add the `update-snapshots` label, then check the screenshots comment |

Write the tests in the same PR. Do not defer them to a follow-up. Assert behaviour, not internals: no mock call counts standing in for outcomes.

To update baselines: `gh pr edit <N> --add-label update-snapshots`. Then review the baseline diff like any other change.

## Authorship and attribution

| Rule                                 | Check                                                                                                                               |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| Commits are authored as Pete Watters | `git config user.name "Pete Watters"` and `git config user.email "2938440+pete-watters@users.noreply.github.com"` before any commit |
| No AI or tool credit anywhere public | No `Co-Authored-By` trailer, no "Generated with" line, no tool names in commits, PRs, issues or docs                                |
| Verify before asking for merge       | `git log origin/dev..HEAD --format='%an <%ae>'` shows only Pete                                                                     |

Setting `git config` is the only control over authorship. A `.mailmap` does not change the commit object.

## Never in a PR

- Another client, employer or repo named in any commit, PR, issue or doc.
- A secret in the client bundle (`NEXT_PUBLIC_*`, `VITE_*`, `EXPO_PUBLIC_*`). Secret-bearing calls go through a server route.
- A code comment Pete did not ask for. See [clean-code.md](clean-code.md#comments).
- Cleanup outside the PR's own change. See [code-cleanup.md](code-cleanup.md).
- An em dash (U+2014).
