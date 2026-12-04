# @cteic/lockfile-guard

CLI that fails CI when a formatter can rewrite a lockfile. It uses only Node built-ins and has no runtime dependencies.

```text
lockfile-guard: FAIL. 1 finding(s) in 1 lockfile(s) against 2 format script(s).

  protected  pnpm-lock.yaml
    The "format:check" script lets Prettier rewrite it. Ignore files read: .prettierignore
    Add the shared ignore list to the "format:check" script:
        prettier --check . --ignore-path node_modules/@cteic/prettier-config/prettierignore --ignore-path .prettierignore
```

## Why

A lockfile has one owner: the package manager. Point a formatter at it and the two fight, with whichever ran last winning. Prettier expands pnpm's inline `resolution: {integrity: sha512-...}` blocks across several lines and flips every quoted key to double quotes; the next `pnpm install` rewrites them inline.

The cost is not the churn, it is that the churn hides the real change. A three-package bump arrives as a diff thousands of lines long, with the real change buried inside it.

## Use

```sh
pnpm add -D @cteic/lockfile-guard
pnpm exec lockfile-guard
```

Add the second line to CI. It reads files and spawns nothing, so it runs in milliseconds and needs no install step of its own.

| Option         | What it does                                                  |
| -------------- | ------------------------------------------------------------- |
| `--root <dir>` | Repo root that holds `package.json`. Default: the current dir |
| `--json`       | Print the report as JSON                                      |
| `--version`    | Print the version                                             |
| `--help`       | Print help                                                    |

Exit codes: 0 pass, 1 findings, 2 usage error or a missing or unreadable file.

## What it checks

### `protected`

Every lockfile in the tree is covered by the ignore files the repo's `format` and `format:check` scripts actually make Prettier read.

"Actually" is the point. Passing `--ignore-path` once stops Prettier reading `.gitignore` and `.prettierignore` on its own, so a script that names only the shared list silently drops the repo's local ignores. The check follows the same rule Prettier does, so it catches that mistake too.

| Script                                                                  | Files read                         | Verdict                             |
| ----------------------------------------------------------------------- | ---------------------------------- | ----------------------------------- |
| `prettier --check .`                                                    | `.gitignore` and `.prettierignore` | Pass only if one lists the lockfile |
| `prettier --check . --ignore-path shared`                               | `shared`                           | Local ignores are dropped           |
| `prettier --check . --ignore-path shared --ignore-path .prettierignore` | `shared` and `.prettierignore`     | The arrangement to aim for          |

Each ignore file is read the way Prettier reads it: lines in order, so a later `!pnpm-lock.yaml` re-includes the lockfile, and paths relative to the ignore file's own directory, so `/pnpm-lock.yaml` covers only the lockfile beside it. A script that chains commands with `&&` or `;` is checked one Prettier invocation at a time, because one command's flags never reach the next.

A format script that runs something other than Prettier is skipped with a note, not failed.

### `native`

No committed `pnpm-lock.yaml` carries a formatter's fingerprints: expanded `resolution:` blocks, or a double-quoted `lockfileVersion`.

This is the check a plain `format:check` cannot do. Once a lockfile has been reformatted and committed, Prettier is happy with it and reports nothing, yet the next install reverts the file and the churn lands in someone else's diff. Only the fingerprint gives it away.

The fingerprint is read for `pnpm-lock.yaml` only. npm and Deno write JSON that Prettier barely changes, and Prettier has no parser for `yarn.lock`, so a guess there would be noise.

## Fix a failing check

| Finding     | Fix                                                                                  |
| ----------- | ------------------------------------------------------------------------------------ |
| `protected` | Add both `--ignore-path` flags to the format scripts, as the report prints them      |
| `native`    | Run `pnpm install --lockfile-only` once and commit the result with the script change |

Do both in one commit. Without the install, the trap moves to the next person who runs one.

## Library use

The checks are pure functions, so you can run them over inputs you supply:

```ts
import { runChecks } from '@cteic/lockfile-guard';

const { findings, notes } = runChecks({
  scripts: [{ name: 'format', command: 'prettier --write .' }],
  lockfiles: [{ path: 'pnpm-lock.yaml', name: 'pnpm-lock.yaml', text }],
  readIgnore: (path) => ignoreFiles[path],
});
```

`findLockfiles`, `fingerprintOf`, `prettierInvocations` and `coversLockfile` are exported too.
