# Decision records for agents

A repo keeps proposals as RFCs in `docs/rfcs/` and decisions as ADRs in `docs/adr/`. [docs/decision-records.md](../docs/decision-records.md) is the standard: names, numbers, status values and the templates. This page says when you write one.

## Which record, if any

| The task                                                                            | Write                                        |
| ----------------------------------------------------------------------------------- | -------------------------------------------- |
| Makes a choice that is costly to reverse, or that a new contributor would ask about | An ADR, in the same PR as the change         |
| Needs more than one PR and has more than one workable approach                      | An RFC first. Stop for Pete before you build |
| Changes a decision an accepted ADR records                                          | A new ADR that supersedes the old one        |
| Anything else: a rename, a bug fix, a dependency bump, a refactor                   | Nothing                                      |

Example that needs an ADR: the PR moves sessions from cookies to tokens in local storage. Example that does not: the PR swaps one date helper for another inside one component.

## Write an ADR

1. List `docs/adr/` and take one past the highest number. Run `git log --diff-filter=D --name-only -- docs/adr/` too: a deleted record keeps its number.
2. Copy `docs/adr/template.md` to `docs/adr/NNNN-short-title.md`. Name the decision, not the topic.
3. Fill in Context, Decision and Consequences. Keep it under a page. State what it costs to reverse.
4. Set `Status: accepted` when Pete made or approved the decision in the task. Otherwise set `Status: proposed` and list it under Pending in the status comment.
5. Commit it with the change it explains.

Pete makes the decision. You record it. Never mark your own proposal `accepted`.

## Write an RFC

1. Copy `docs/rfcs/template.md` to `docs/rfcs/NNNN-short-title.md` with `Status: draft`.
2. Give at least two alternatives, one of them "do nothing".
3. Open it as its own PR and stop. Build after Pete sets `Status: accepted`.
4. When the work lands, set `Status: implemented` and name the ADRs it produced under Outcome.

## Never

- Edit, rename or delete an ADR whose status is `accepted`, `rejected` or `superseded by NNNN`. The one edit allowed is `accepted` to `superseded by NNNN`.
- Reuse a number.
- Put an open question in an ADR. An ADR holds a decision that is made. Open questions go in an RFC or the status comment.
- Record a decision only in a PR description or a chat. Those are not in the repo.

## Check before you open the PR

```sh
git fetch origin
pnpm dlx @cteic/decision-records --base origin/<base branch>
```

Use the branch the PR merges into, for example `origin/dev` or `origin/main`. If the package is not on npm yet, skip the command: `decision-records.yml` runs the same check on the PR from source.

It reports a missing `docs/adr/`, a malformed or duplicate name, a missing or invalid status, and a changed accepted, rejected or superseded ADR. Fix every finding it lists, even where the repo runs it as a warning.
