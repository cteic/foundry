# @cteic/decision-records

Checks a repo's RFCs and its ADRs (architecture decision records) against the [cteic standard](https://github.com/cteic/foundry/blob/dev/docs/decision-records.md). It runs as a CLI or a GitHub Action. It uses only Node built-ins and has no runtime dependencies.

```text
decision-records: WARN  (warn only: exit code stays 0. Pass --strict to fail)
  3 ADRs in docs/adr
  1 RFC in docs/rfcs
  frozen records compared with origin/dev (18fc314)

  docs/adr/0003-cache-prices.md  [invalid-status]
    Status "done" is not allowed. Allowed: proposed, accepted, rejected, superseded by NNNN.

  docs/adr/0001-use-hosted-postgres.md  [frozen-body-edited]
    This record was "accepted" on the base, so its text is frozen. Write a new record that supersedes it.
```

## Install

```sh
pnpm add --save-dev @cteic/decision-records
```

Needs Node 24 or later. `--base` also needs git.

## Usage

```sh
pnpm exec decision-records                     # check names, numbers and statuses
pnpm exec decision-records --base origin/dev   # also compare accepted ADRs with a base
pnpm exec decision-records --strict            # exit 1 on a finding
pnpm exec decision-records --json              # machine-readable report
```

## What it checks

A record is a file named `NNNN-short-title.md`. `README.md` and `template.md` are not records. Files that do not end in `.md` are ignored.

| Rule                    | Reported when                                                                               |
| ----------------------- | ------------------------------------------------------------------------------------------- |
| `missing-adr-dir`       | The ADR folder does not exist                                                               |
| `no-adrs`               | The ADR folder holds no record, for example only `template.md`                              |
| `malformed-name`        | A Markdown file is not `NNNN-short-title.md`: four digits, lower-case words, hyphens        |
| `duplicate-number`      | Two records in one folder share a number                                                    |
| `missing-status`        | A record has no `Status:` line                                                              |
| `invalid-status`        | The status is not one of the allowed values below                                           |
| `superseded-by-unknown` | `superseded by NNNN` names a record that is not in the folder, or the record itself         |
| `frozen-body-edited`    | With `--base`: an ADR that was frozen on the base has different text                        |
| `frozen-status-changed` | With `--base`: a frozen ADR's status changed, other than `accepted` to `superseded by NNNN` |
| `frozen-record-removed` | With `--base`: a frozen ADR was deleted or renamed                                          |

| Record | Allowed statuses                                            |
| ------ | ----------------------------------------------------------- |
| ADR    | `proposed`, `accepted`, `rejected`, `superseded by NNNN`    |
| RFC    | `draft`, `accepted`, `rejected`, `withdrawn`, `implemented` |

The status is the first line that reads `Status: <value>`, with or without a list marker. Case does not matter.

An ADR is frozen once its status is `accepted`, `rejected` or `superseded by NNNN`. The check compares each frozen ADR at the merge base of `--base` and `HEAD` with the file in the working tree, leaving out the status line. A `proposed` ADR may change freely. RFCs are never frozen.

The RFC folder is optional. The ADR folder is not: a repo with no decision record is what this check exists to find.

## Options

| Option            | Default     | What it does                                                   |
| ----------------- | ----------- | -------------------------------------------------------------- |
| `--base <ref>`    | none        | Compare frozen ADRs with the merge base of this ref and `HEAD` |
| `--adr-dir <dir>` | `docs/adr`  | Folder that holds the ADRs                                     |
| `--rfc-dir <dir>` | `docs/rfcs` | Folder that holds the RFCs                                     |
| `--strict`        | off         | Exit 1 when there is a finding                                 |
| `--json`          | off         | Print the report as JSON                                       |
| `--version`       |             | Print the version                                              |
| `--help`          |             | Print the help                                                 |

Folders are read relative to the directory the command runs in.

## Exit codes

| Code | Meaning                                                        |
| ---- | -------------------------------------------------------------- |
| `0`  | No finding, or findings without `--strict`                     |
| `1`  | Findings with `--strict`                                       |
| `2`  | Usage error, or a git error such as a base ref that is missing |

Warn-only is the default, so adding the check to a repo never blocks a merge. Pass `--strict` once the repo's records are clean.

## GitHub Action

Most repos call the reusable workflow, which needs no install step: see [Decision records](https://github.com/cteic/foundry/blob/dev/README.md#decision-records) in the foundry README. To run the check inside a job of your own, use the action. Check out with full history: the default shallow clone has no merge base.

```yaml
steps:
  - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
    with:
      fetch-depth: 0
      persist-credentials: false
  - uses: cteic/foundry/packages/decision-records@<commit sha>
    with:
      strict: true
```

| Input        | Default                        | What it does                                             |
| ------------ | ------------------------------ | -------------------------------------------------------- |
| `base`       | the pull request's base branch | Ref to compare frozen ADRs with                          |
| `adr-dir`    | `docs/adr`                     | Folder that holds the ADRs                               |
| `rfc-dir`    | `docs/rfcs`                    | Folder that holds the RFCs                               |
| `strict`     | `false`                        | Fail the job on a finding                                |
| `setup-node` | `true`                         | Set to `false` when the job already has Node 24 or later |

The action writes the report to the job log and the job summary. In warn-only mode it also adds one warning annotation to the run.
