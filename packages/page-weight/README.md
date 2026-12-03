# @cteic/page-weight

CLI that measures what each page of a static build costs before its images: the HTML, plus every same-origin script and stylesheet it references, gzipped. It fails when a page is over budget.

It meets the measure script contract of Foundry's [bundle-size workflow](https://github.com/cteic/foundry/blob/dev/docs/measurement.md), so the workflow can post its table on every pull request.

## Use

```sh
pnpm add -D @cteic/page-weight
pnpm build
pnpm exec page-weight --budget 16
```

```text
| Page | HTML + CSS + JS (gz) | Budget | Status |
| --- | ---: | ---: | :---: |
| `/` | 7.2 kB | 16.0 kB | PASS |
| `/work/krang/` | 8.1 kB | 16.0 kB | PASS |
```

| Option              | What it does                                                                              |
| ------------------- | ----------------------------------------------------------------------------------------- |
| `--build-dir <dir>` | Build output to measure. Default: `dist`                                                  |
| `--budget <kB>`     | Budget per page in kB. Default: 16                                                        |
| `--ignore <regex>`  | Skip HTML files whose name matches. Repeatable. Default: search engine verification files |
| `--json <file>`     | Write the measurements to a file                                                          |
| `--base <file>`     | A `--json` file from the base commit. Adds a "vs base" column                             |
| `--markdown <file>` | Write the table to a file                                                                 |

Exit codes: 0 every page within budget, 1 a page over budget or no pages found, 2 usage error or unreadable file.

## In CI

Commit a wrapper that imports the package. The workflow checks that the wrapper exists before installing dependencies, then runs it after the build.

```js
// scripts/page-weight.mjs
import process from 'node:process';

import { run } from '@cteic/page-weight';

process.exitCode = run(process.argv.slice(2), {
  cwd: process.cwd(),
  stdout: (text) => process.stdout.write(text),
  stderr: (text) => process.stderr.write(text),
});
```

```yaml
jobs:
  page-weight:
    permissions:
      contents: read
      pull-requests: write
    uses: cteic/foundry/.github/workflows/bundle-size.yml@<commit sha>
    with:
      build-dir: dist
      measure-script: scripts/page-weight.mjs
      report-name: page-weight
```

## Why 16 kB

A static marketing page with inlined CSS and no client framework weighs 5 to 9 kB gzipped. 16 kB leaves room for copy and small components, and still fails on a client framework or an analytics bundle, which adds 40 kB or more. Set your own budget from a measured baseline, as [docs/measurement.md](https://github.com/cteic/foundry/blob/dev/docs/measurement.md) describes.
