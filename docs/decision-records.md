# Decision records

Every cteic repo keeps two kinds of record in the same two folders, so anyone can find why the code is the way it is. The process is small on purpose: one template each, numbered files, no meeting.

| Record | Answers                        | Written                   | After it is accepted                            |
| ------ | ------------------------------ | ------------------------- | ----------------------------------------------- |
| RFC    | "What should we do, and how?"  | Before the work           | It may go stale. Nobody keeps it up to date     |
| ADR    | "What did we decide, and why?" | When the decision is made | Its text never changes. A new ADR supersedes it |

An RFC (request for comments) proposes a change and compares the options. An ADR (architecture decision record) records one decision and its reason, in under a page.

The two do not pair up. One RFC can produce several ADRs or none, and most ADRs have no RFC.

## When to write one

**ADR:** write one for a choice that is costly to reverse, or that a new contributor would otherwise have to ask about.

| Decision                                                                  | ADR? | Why                                                       |
| ------------------------------------------------------------------------- | ---- | --------------------------------------------------------- |
| Store accounts in a hosted Postgres database, not in SQLite on the device | Yes  | Moving the data later is a migration, and people will ask |
| Use `date-fns` to format one timestamp in one component                   | No   | Swapping it is a ten-minute change that the diff explains |

More examples that need one: the framework, the hosting provider, the auth method, a public API shape, dropping support for a platform. More that do not: a rename, a dependency bump, a refactor that keeps behaviour, anything a lint rule already states.

**RFC:** write one before work that needs more than one pull request and has more than one workable approach. Skip it for everything else. Example: "add offline mode" gets an RFC, "add a CSV export button" does not.

## Layout

```text
docs/
  adr/
    template.md
    0001-use-hosted-postgres.md
    0002-sign-in-with-passkeys.md
  rfcs/
    template.md
    0001-offline-mode.md
```

`docs/adr/` is required and holds at least one record. `docs/rfcs/` appears with the first RFC. Each folder may also hold a `README.md`.

## Names and numbers

A record is named `NNNN-short-title.md`: four digits, then lower-case words joined by hyphens. Example: `0007-cache-prices-at-the-edge.md`.

- ADRs and RFCs each count from `0001` on their own.
- Take the next free number. Never reuse a number, even one whose record was rejected.
- The title says the decision, not the topic: `0003-sign-in-with-passkeys.md`, not `0003-auth.md`.

## Status

Each record has one `Status:` line near the top. Copy the template to get it in the right place.

```markdown
# 0002. Sign in with passkeys

- Status: accepted
- Date: 2026-12-09
```

| ADR status           | Meaning                                                                       |
| -------------------- | ----------------------------------------------------------------------------- |
| `proposed`           | Under discussion. The text may still change                                   |
| `accepted`           | Decided. The text is frozen                                                   |
| `rejected`           | Decided against. The text is frozen. Kept so nobody proposes it again unaware |
| `superseded by NNNN` | Replaced by ADR `NNNN`. The text stays as it was                              |

| RFC status    | Meaning                                              |
| ------------- | ---------------------------------------------------- |
| `draft`       | Being written or discussed                           |
| `accepted`    | Approved. The work may start                         |
| `rejected`    | Turned down                                          |
| `withdrawn`   | Dropped by its author                                |
| `implemented` | Built. Read the code and the ADRs for current detail |

A record is accepted when the pull request that sets `Status: accepted` merges. For a small decision, open the ADR as `accepted` in the same pull request as the code.

## Supersede an ADR

Never edit an accepted ADR, not even to fix a typo or add a note. To change a decision:

1. Write a new ADR with the next number. Its context says which record it replaces and what changed.
2. In the old ADR, change only the status line: `Status: superseded by 0009`.
3. Merge both in one pull request.

Example: `0001-use-hosted-postgres.md` is accepted. A year later the app moves to SQLite. `0009-move-to-sqlite.md` records the new decision, and `0001` gets `Status: superseded by 0009`. Every other line of `0001` stays as it was.

## The check

[`@cteic/decision-records`](../packages/decision-records/README.md) checks the findings below, and `decision-records.yml` runs it on each pull request. It does not catch a reused number after a proposed ADR or any RFC is deleted, because the deleted record is no longer in the folder.

| Finding                                          | Example                                                               |
| ------------------------------------------------ | --------------------------------------------------------------------- |
| `docs/adr/` is missing, or holds no record       | A repo with RFCs and no ADR                                           |
| A name is malformed                              | `docs/adr/7-Auth.md`                                                  |
| Two records share a number                       | `0004-a.md` and `0004-b.md`                                           |
| A status is missing or not in the tables         | `Status: done`                                                        |
| `superseded by` names a record not in the folder | `Status: superseded by 0042` with no `0042`                           |
| A pull request changes a frozen ADR              | Editing, deleting or renaming an accepted, rejected or superseded ADR |

The check warns by default and never fails the job. Set `strict: true` in the workflow to make a finding fail the pull request.

## Adopt it in a repo

1. Copy [`docs/adr/template.md`](adr/template.md) and [`docs/rfcs/template.md`](rfcs/template.md) into the same paths.
2. Write `docs/adr/0001-<short-title>.md` for the largest decision the repo has already made, such as its framework.
3. Add the workflow caller from the [README](../README.md#decision-records).
4. Link [`agents/decision-records.md`](../agents/decision-records.md) from the repo's `CLAUDE.md`.
