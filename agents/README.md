# Agent rules

Every product repo must link these files. It must not restate or contradict them. One source means one place to fix a number. Remove any repo-local rule that conflicts with one of these files. For example, a repo rule that bans stacked PRs goes, because [pr-standards.md](pr-standards.md#stacked-prs) allows them.

| File                                       | Holds                                                                                                  |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| [pr-standards.md](pr-standards.md)         | Size limits, stacked PRs, quality gate, title and body, status comment, screenshots, tests, authorship |
| [react-components.md](react-components.md) | Container, presentational and layout components, pure logic, file names, tests                         |
| [clean-code.md](clean-code.md)             | Size limits, names, functions, errors, comments and modules for every file                             |
| [code-cleanup.md](code-cleanup.md)         | Auditing old code and removing dead code, stale comments and exemptions                                |
| [testing.md](testing.md)                   | The testing trophy, queries, user events, what to fake, flaky tests                                    |
| [go.md](go.md)                             | Go layout, errors, context, interfaces, tests, fuzzing, dependencies, the gate                         |
| [decision-records.md](decision-records.md) | When to write an RFC, when to write an ADR, and what never to edit                                     |
| [mcp.md](mcp.md)                           | MCP servers: transports, tool design, untrusted text, secrets, spending, tests                         |
| [design.md](design.md)                     | Atomic design levels, tokens over raw values, Figma to code naming, hand-over                          |

## Link from a product repo

Paste these two lines into the repo's `CLAUDE.md` (and `AGENTS.md` if it has one):

```markdown
## PR standards

Follow https://github.com/cteic/foundry/blob/dev/agents/pr-standards.md for every PR. Do not restate it here.
```

A repo with React code (web or native) also adds:

```markdown
## React components

Follow https://github.com/cteic/foundry/blob/dev/agents/react-components.md for every component. Do not restate it here.
```

Every repo also adds:

```markdown
## Clean code

Follow https://github.com/cteic/foundry/blob/dev/agents/clean-code.md for every file. Do not restate it here.
```

Every repo with tests also adds:

```markdown
## Testing

Follow https://github.com/cteic/foundry/blob/dev/agents/testing.md for every test. Do not restate it here.
```

Every repo also adds:

```markdown
## Decision records

Follow https://github.com/cteic/foundry/blob/dev/agents/decision-records.md to decide when a change needs an RFC or an ADR. Do not restate it here.
```

A repo with an MCP server also adds:

```markdown
## MCP servers

Follow https://github.com/cteic/foundry/blob/dev/agents/mcp.md for every MCP server. Do not restate it here.
```

A repo with Go code also adds:

```markdown
## Go

Follow https://github.com/cteic/foundry/blob/dev/agents/go.md for every Go file. Do not restate it here.
```

A repo that serves a public web page also adds:

```markdown
## Public web pages

Follow https://github.com/cteic/foundry/blob/dev/agents/web-pages.md for every public page. Do not restate it here.
```

Do not copy the rules into the repo. A copy drifts. If a repo needs a stricter rule, add only that rule next to the link.
