# 0001. Adopt RFCs and ADRs in every repo

- Status: accepted
- Date: 2026-12-09
- RFC: none

## Context

Product repos recorded decisions in different places or not at all. One repo had proposals in `docs/rfcs/` and no decision record, and no check reported it. Foundry itself had neither. A scaffold fixes new repos only, so an existing repo needs a check to find the gap.

## Decision

We will keep RFCs in `docs/rfcs/` and ADRs in `docs/adr/` in every repo, in the format [decision-records.md](../decision-records.md) sets. An ADR is required for a choice that is costly to reverse, or that a new contributor would otherwise have to ask about. `@cteic/decision-records` checks the records on each pull request and warns by default. Foundry follows the same standard, starting with this record.

## Consequences

- Every repo answers "why is it built this way?" in one known folder.
- An accepted ADR cannot be corrected in place. A changed decision costs a new record.
- A warning does not stop a merge, so a repo can ignore the check until its owner sets `strict: true`.
- Each product repo needs a one-time change: the two templates, a first ADR and a workflow caller.
