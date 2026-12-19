# Code cleanup for agents

A cleanup is its own task. Run one only when Pete asks for it, for example "audit `apps/web` for dead code" or a scheduled cleanup run. A feature or fix PR never cleans up code outside its own change: note what you saw in the PR's Pending list instead.

Old code costs every reader. A reviewer still reads an unused export, a commented-out block or a TODO from two years ago, and an agent still copies it.

## What an audit looks for

| Finding                                                | Find it with                                                    | Fix                                                                          |
| ------------------------------------------------------ | --------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Unused files, exports and dependencies                 | `pnpm dlx knip`, then confirm each with `git grep`              | Delete them. Delete their tests in the same commit                           |
| Commented-out code                                     | Read each comment block. Code that would parse is commented out | Delete it. Git keeps the history                                             |
| A comment that restates the code, or no longer matches | Read the comment next to the code it describes                  | Delete it. Move a real why into a name or a constant                         |
| `TODO`, `FIXME`, `HACK` or `XXX`                       | The marker search below the table                               | Open a Linear issue (`CTE-123`) and delete the comment, or delete it if done |
| A file on the `oversized` list                         | The `oversized` array in `eslint.config.js`                     | Split the file by what changes together, then delete its line                |
| A rule turned off for a file list                      | `'off'` entries with a `files` glob in `eslint.config.js`       | Fix the findings, then delete the exemption                                  |
| A feature flag that is on for everyone                 | The flag's definition and its last change                       | Delete the flag and the branch that is never taken                           |

Find the markers with:

```sh
git grep -nE 'TODO|FIXME|HACK|XXX'
```

`knip` reports leads, not facts. A file loaded by a string path, a dynamic `import()`, a framework convention such as a Next.js `page.tsx`, or a config file looks unused to it. Confirm each finding before you delete it.

## Delete, or ask first

| Delete in a cleanup PR                                                                                                      | Ask Pete first                                                                     |
| --------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Commented-out code                                                                                                          | An export of a published package. Consumers outside the repo may import it         |
| A comment that restates the next line                                                                                       | Anything referenced by a string: routes, config keys, dynamic imports              |
| An unused private function or file, confirmed by grep                                                                       | A comment with licence, legal or security wording                                  |
| A dependency with no import and no use in a `package.json` script or config file, confirmed by `git grep` and a clean build | A directive: `eslint-disable`, `@ts-expect-error`, `prettier-ignore`, `//go:build` |
| A `TODO` already done, or moved to a Linear issue                                                                           | Code that looks dead but has no test proving it is unreachable                     |

## Run a cleanup in 6 steps

1. Fetch and fast-forward: `git fetch origin && git status -sb`, then `git pull --ff-only`. If the pull refuses, the branch has diverged: stop and tell Pete.
2. Audit first and change nothing. List every finding as a table: `file:line`, finding, proposed fix, delete or ask.
3. Send the table to Pete. Pete's calls on the table go in the chat or a Linear issue, never in a repo file. A fix that meets the bar in [decision-records.md](decision-records.md) still gets its ADR.
4. Fix only the rows Pete approves. Make one PR per concern, for example `chore(web): delete unused exports` and `chore(web): remove commented-out code`. Keep each PR inside the [size limits](pr-standards.md#size-limits).
5. Change no behaviour. The existing tests pass without edits, apart from tests of code you deleted.
6. Run the quality gate and open the PR as [pr-standards.md](pr-standards.md) describes.

## Worked example

Pete asks for a cleanup of `packages/alerts`. The audit table:

| Location             | Finding                                  | Proposed fix                         | Call   |
| -------------------- | ---------------------------------------- | ------------------------------------ | ------ |
| `src/rules.ts:40-52` | Commented-out `legacyThreshold` function | Delete                               | Delete |
| `src/format.ts:12`   | `// format the number` above `format(n)` | Delete                               | Delete |
| `src/index.ts:8`     | Export `toLegacyAlert` has no importer   | Delete export and its test           | Ask    |
| `src/notify.ts:77`   | `TODO: retry on 429`                     | Open a Linear issue, delete the TODO | Delete |

`toLegacyAlert` is a published package's export, so it waits for Pete. The other three rows become one PR: `chore(alerts): remove commented-out code and stale comments`.
