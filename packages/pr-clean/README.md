# @cteic/pr-clean

Checks a branch before its pull request goes public. It catches the mistakes an unattended coding agent makes: wrong commit identity, co-author trailers, tool credit lines and em dashes. With `--prose`, it also fails filler words, hedges and long sentences in changed prose. It runs as a CLI, a pre-push hook or a CI step. It uses only Node built-ins and has no runtime dependencies.

```text
pr-clean: FAIL
  2 commits checked against origin/HEAD (18fc314)

  author       fail  2 findings
  trailers     fail  1 finding
  attribution  pass
  em-dash      pass

author
  4f2a9c1  author: The author is not on the allowed list
      Some Tool <tool@example.com>
  4f2a9c1  committer: The committer is not on the allowed list
      Some Tool <tool@example.com>
  Set your identity, then rewrite the commits with it:
    git config user.name "<name>" && git config user.email "<email>"
    git rebase <base> --exec 'git commit --amend --no-edit --reset-author'

trailers
  4f2a9c1  co-authored-by: Commit message: A co-author trailer
      Co-authored-by: Some Tool <tool@example.com>
  Reword the commits and delete those lines:
    git rebase --interactive <base>
```

## Install

```sh
pnpm add --save-dev @cteic/pr-clean
```

Needs Node 24 or later and git.

## Usage

```sh
pnpm exec pr-clean --allow-author "Ada Example <ada@example.com>"
pnpm exec pr-clean --base origin/dev      # compare with another ref
pnpm exec pr-clean --pr-body-file body.md # also check the PR text
pnpm exec pr-clean --skip em-dash         # turn one rule off
pnpm exec pr-clean --json                 # machine-readable report
pnpm exec pr-clean --dry-run              # report, but always exit 0
```

## Rules

`pr-clean` reads the commits in `<base>..HEAD` and the lines the branch adds since the merge base. It never reads lines that were already on the base, so old text cannot fail a new branch.

| Rule              | Fails when                                                                                                                                                                                             | Reads                                                                       |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------- |
| `author`          | A commit's author or committer is not on the allowed list. Both must match `Name <email>` exactly                                                                                                      | Commits                                                                     |
| `trailers`        | A commit message holds a co-author trailer, a credit line or a tool session link                                                                                                                       | Commit messages                                                             |
| `attribution`     | An added line, or the PR body, credits a coding tool                                                                                                                                                   | Added lines, PR body                                                        |
| `em-dash`         | An em dash (U+2014) appears in an added line of a prose file, in a commit message or in the PR body                                                                                                    | Added lines of `.md`, `.mdx` and `.txt`, commit messages, PR body           |
| `prose`           | A changed sentence holds a filler word or a hedge, runs over the word limit, or the changed text is dense with soft tells. Off unless `--prose` or `"prose": true`                                     | Changed sentences of `.md` and `.mdx` files, commit message bodies, PR body |
| `claude-settings` | `.claude/settings.json` is missing, or does not set `includeCoAuthoredBy` to `false` and `attribution.commit` and `attribution.pr` to `""`. Off unless `--claude-settings` or `"claudeSettings": true` | `.claude/settings.json` in the working tree                                 |

The `author` rule has no default list. With no allowed author and no `--skip author`, `pr-clean` exits 2 instead of passing a check it did not run.

A commit that GitHub creates in the browser, such as a merge or an applied suggestion, has the committer `GitHub <noreply@github.com>`. Add that identity to the list if your branches hold such commits.

### Credit patterns

The `trailers` and `attribution` rules share one short pattern list, in [`src/patterns.ts`](src/patterns.ts). Each pattern has a test.

| Pattern           | Matches                                                                                | Checked in               |
| ----------------- | -------------------------------------------------------------------------------------- | ------------------------ |
| `co-authored-by`  | A line that starts with `Co-authored-by:`                                              | Commit messages, PR body |
| `generated-line`  | A line that starts with `Generated with` or `Generated by`                             | Commit messages          |
| `session-trailer` | A trailer such as `<Tool>-Session:` for a known coding tool                            | Commit messages, PR body |
| `generated-link`  | `Generated with` or `Generated by`, then a Markdown link                               | Added lines, PR body     |
| `generated-tool`  | `Generated with`, `by` or `using`, then the name of a known coding tool                | Added lines, PR body     |
| `built-with-tool` | `Built`, `written`, `created`, `made` or `authored` `with` or `by` a known coding tool | Everywhere               |
| `session-link`    | A link to a coding tool session                                                        | Everywhere               |

Ordinary product text passes: `Code generated by protoc-gen-go`, `Built with TypeScript` and `Docs are generated by the build` match nothing. Tool names are case-sensitive, so `rows created by cursor` passes.

### Prose rule

The `prose` rule enforces the writing rules that a reviewer would otherwise repeat on every PR. It is off by default. Turn it on with `--prose`, `"prose": true` in the config, or `prose: true` in the reusable workflow. The workflow's `prose: false` leaves the choice to the repo's config.

| Check           | Fails when                                                                                            | Example                                  |
| --------------- | ----------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| `filler`        | A sentence holds `just`, `simply`, `quite`, `essentially` or `generally`                              | `It just works.`                         |
| `hedge`         | A sentence holds a hedge such as `probably`, `maybe`, `perhaps`, `seems to`, `I think` or `sort of`   | `The build probably fails.`              |
| `long-sentence` | A sentence has more than 25 words. Change the limit with `--max-sentence-words` or `maxSentenceWords` | A 31-word sentence                       |
| `tells`         | The changed text has 250 words or more and over 4 soft tells per 1,000 words                          | Triads, rhetorical questions, `not just` |

Each pattern lives in [`src/patterns.ts`](src/patterns.ts) and has a test. The rule leaves out `might`, `could` and `likely`, because technical prose uses them for real conditions.

The soft tells come from the `tells` skill scanner. They are `not just`, a negative contrast, a rhetorical question and a triad (`A, B and C`). The rest are an opening But, And, So or Yet, `that's the point` and `here's why`. Each one is ordinary alone. The check fails on density, with the scanner's budget of 4 per 1,000 words.

The rule reads whole sentences, so a sentence that wraps across lines counts once. It checks a sentence when any of its lines changed on the branch. A file that already breaks the rules can still take a new line, and only the sentences that line touches are checked.

It skips text that is not the author's prose:

- frontmatter, fenced code blocks and HTML comments
- inline code, link targets and bare URLs
- quoted lines (`>`), table rows, HTML blocks and indented code
- commit subject lines, which `@cteic/commitlint-config` checks

For rewrites of the flagged sentences, run [`@cteic/prose-suggest`](../prose-suggest/README.md). It asks Claude for a plainer version of each one and never edits a file.

### Vale

`pr-clean-vale` runs [Vale](https://vale.sh), the prose linter, on the `.md` and `.mdx` files a branch changes. It reports only the alerts on added lines, like the `prose` rule. Vale is a separate binary: install it first, from <https://vale.sh/docs/install>.

```sh
pnpm exec pr-clean-vale --base origin/dev
```

The shared config is [`vale/.vale.ini`](vale/.vale.ini). It uses Vale's own rules, the write-good v0.4.1 and alex v0.2.3 styles, and an `AISpeak` style taken from an existing Vale setup. The styles ship inside this package, so the check needs no `vale sync` and no network.

Only error-level alerts fail. The config sets these rules to `error`:

| Rule                 | Fails on                                             | Example                    |
| -------------------- | ---------------------------------------------------- | -------------------------- |
| `AISpeak.Phrases`    | Stock phrases that read as machine-written           | `leverage`, `in order to`  |
| `AISpeak.Openings`   | Stock openings                                       | `When it comes to`         |
| `alex.Condescending` | Words that talk down to the reader                   | `easy`, `obviously`        |
| `write-good.ThereIs` | A sentence that opens with `There is` or `There are` | `There is a cache that...` |
| `Vale.Repetition`    | A word typed twice                                   | `the the`                  |

Pass `--config <path>` to use a repo's own Vale config instead, or `--min-alert-level warning` to see the softer alerts as well.

### Which tool owns which rule

Each rule runs in one place, so one mistake gives one finding.

| Rule                                     | Owner                  | Off in the other       |
| ---------------------------------------- | ---------------------- | ---------------------- |
| Em dash                                  | pr-clean `em-dash`     | Vale has none          |
| Tool credit lines                        | pr-clean `attribution` | Vale has none          |
| Filler words and hedges                  | pr-clean `prose`       | `write-good.Weasel`    |
| Sentence length                          | pr-clean `prose`       | Vale has none          |
| Soft tells, including an opening "So"    | pr-clean `prose`       | `write-good.So`        |
| Repeated words                           | Vale `Vale.Repetition` | `write-good.Illusions` |
| Stock phrases, condescension, `There is` | Vale                   | pr-clean has none      |

One overlap remains. `simply` is a pr-clean filler word and an alex condescending word, so it gets two findings.

### When a match is real product text

- End the line with a comment that holds `pr-clean-allow`, for example `<!-- pr-clean-allow -->` in Markdown or `// pr-clean-allow` in code. The `attribution`, `em-dash` and `prose` rules and `pr-clean-vale` skip that line.
- Or skip whole files with `--ignore <glob>` or the `ignore` config key.

When `pr-clean` checks the repo that holds its own source, it skips its own `src/patterns.ts` and `src/**/*.test.ts`, because those files must hold the text they search for.

## Options

| Option                     | Default                  | What it does                                                          |
| -------------------------- | ------------------------ | --------------------------------------------------------------------- |
| `--base <ref>`             | `origin/HEAD`            | Ref to compare with                                                   |
| `--allow-author <author>`  | none                     | Allowed `Name <email>`. Repeatable. Adds to the config list           |
| `--skip <rule>`            | none                     | Turn a rule off. Repeatable                                           |
| `--pr-body-file <path>`    | none                     | Also check the PR body in this file                                   |
| `--config-ref <ref>`       | none                     | Read the config from this git ref, not the working tree               |
| `--ignore <glob>`          | none                     | Skip matching paths in `attribution` and `em-dash`. Repeatable        |
| `--em-dash-files <glob>`   | `*.md`, `*.mdx`, `*.txt` | Files the `em-dash` rule reads. Repeatable. `'*'` checks code as well |
| `--claude-settings`        | off                      | Also run the `claude-settings` rule                                   |
| `--prose`                  | off                      | Also run the `prose` rule                                             |
| `--prose-files <glob>`     | `*.md`, `*.mdx`          | Files the `prose` rule reads. Repeatable                              |
| `--max-sentence-words <n>` | `25`                     | Longest sentence the `prose` rule allows                              |
| `--json`                   | off                      | Print the report as JSON                                              |
| `--dry-run`                | off                      | Report, but always exit 0                                             |
| `--version`                |                          | Print the version                                                     |
| `--help`                   |                          | Print the help                                                        |

A glob with no `/` matches the file name in any directory: `*.md` matches `docs/a.md`. A glob with a `/` matches the whole path from the repo root.

## Exit codes

| Code | Meaning                                                                           |
| ---- | --------------------------------------------------------------------------------- |
| `0`  | No findings                                                                       |
| `1`  | At least one finding                                                              |
| `2`  | Usage error, bad config, no allowed author, or a git error such as a missing base |

## Config

Put defaults in `.pr-clean.json` at the repo root, or under a `pr-clean` key in `package.json`. `.pr-clean.json` wins when both exist. List flags add to the config lists. `--base`, `--em-dash-files`, `--prose-files` and `--max-sentence-words` replace the config value.

```json
{
  "base": "origin/dev",
  "allowAuthors": ["Ada Example <ada@example.com>"],
  "skip": [],
  "ignore": ["CHANGELOG.md"],
  "emDashFiles": ["*.md", "*.mdx", "*.txt"],
  "claudeSettings": true,
  "prose": true,
  "proseFiles": ["*.md", "*.mdx"],
  "maxSentenceWords": 25
}
```

The config can turn rules off, so a pull request must not choose its own. In CI pass `--config-ref` with the base branch, for example `--config-ref origin/dev`. `pr-clean` then reads `.pr-clean.json` or the `package.json` key from that ref and ignores the copy on the branch. A change to the config takes effect once it merges. `pr-clean-vale` takes the same flag.

## JSON report

```json
{
  "verdict": "fail",
  "dryRun": false,
  "base": { "ref": "origin/HEAD", "sha": "18fc314..." },
  "commits": 2,
  "rules": [
    {
      "rule": "author",
      "status": "fail",
      "findings": [
        {
          "rule": "author",
          "check": "committer",
          "location": { "kind": "commit", "commit": "4f2a9c1..." },
          "message": "The committer is not on the allowed list",
          "excerpt": "Some Tool <tool@example.com>"
        }
      ]
    }
  ]
}
```

`status` is `pass`, `fail` or `skipped`. A `location` is a commit, a file with a line number (`"kind": "file"`), a line of the PR body (`"kind": "pr-body"`), or a whole file (`"kind": "path"`).

## Commit subjects

`pr-clean` does not check Conventional Commits. `@cteic/commitlint-config` owns that rule, and commitlint checks the same range:

```sh
pnpm exec commitlint --from origin/dev --to HEAD
```

## Pre-push hook

Save as `.git/hooks/pre-push` and make it executable, or call the same line from your hook manager. Keep the allowed author in the config file so the hook stays one line:

```sh
#!/bin/sh
pnpm exec pr-clean --base origin/dev --prose && exec pnpm exec pr-clean-vale --base origin/dev
```

git stops the push when `pr-clean` exits 1.

## CI

cteic repos call the reusable `pr-clean.yml` workflow in foundry instead: see the foundry README. For any other repo, check out the pull request's head commit with full history. The default checkout is a merge commit that GitHub creates, and its committer is not yours.

```yaml
name: PR clean

on:
  pull_request:

permissions:
  contents: read

jobs:
  pr-clean:
    runs-on: ubuntu-latest
    timeout-minutes: 5
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          ref: ${{ github.event.pull_request.head.sha }}
          fetch-depth: 0
          persist-credentials: false
      - uses: pnpm/action-setup@73e46992e05b19abd31f2f3c20e0e7370d762115 # v6.1.1
      - uses: actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1 # v7.1.0
        with:
          node-version: 24
          cache: pnpm
      - run: pnpm install --frozen-lockfile
      - name: Check the branch and the PR text
        env:
          PR_BODY: ${{ github.event.pull_request.body }}
          BASE_REF: ${{ github.base_ref }}
        run: |
          printf '%s\n' "$PR_BODY" > "$RUNNER_TEMP/pr-body.md"
          pnpm exec pr-clean --base "origin/$BASE_REF" --config-ref "origin/$BASE_REF" --pr-body-file "$RUNNER_TEMP/pr-body.md"
```
