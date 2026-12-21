# @cteic/site-check

CLI that reads a static build and fails on defects that hide a site from search engines and AI assistants, or that a reviewer misses by eye. It needs no browser and no network.

[agents/web-pages.md](https://github.com/cteic/foundry/blob/dev/agents/web-pages.md) holds the full rules for a public page. This package checks the ones a build can prove.

## Use

```sh
pnpm add -D @cteic/site-check
pnpm build
pnpm exec site-check
```

```text
| Page | Rule | Defect |
| --- | --- | --- |
| `/desktop/` | canonical | missing <link rel="canonical"> |
| `/desktop/` | image-alt | alt text reads like a file name: "Dashboard after-dashboard-light" |
| `/work/` | parent-route | pages sit under this path but it has no page and no redirect, so it returns 404 |
| `(site)` | llms-txt | missing llms.txt |
```

| Option              | What it does                                                                              |
| ------------------- | ----------------------------------------------------------------------------------------- |
| `--build-dir <dir>` | Build output to check. Default: `dist`                                                    |
| `--ignore <regex>`  | Skip HTML files whose name matches. Repeatable. Default: search engine verification files |
| `--skip <rule>`     | Leave a rule out. Repeatable                                                              |
| `--json <file>`     | Write the findings to a file                                                              |
| `--markdown <file>` | Write the table to a file                                                                 |

Exit codes: 0 no defects, 1 a defect or no pages found, 2 usage error or unreadable file.

## Rules

Every page:

| Rule        | Fails when                                                                            |
| ----------- | ------------------------------------------------------------------------------------- |
| `lang`      | `<html>` has no `lang`                                                                |
| `title`     | `<title>` is missing or empty                                                         |
| `viewport`  | The viewport meta tag is missing                                                      |
| `h1`        | The page has no `h1`, or more than one                                                |
| `main`      | The page has no `<main>`, or more than one                                            |
| `link-name` | A link has an empty `href`, or no text, label or named image                          |
| `image-alt` | An image has no `alt`, or its `alt` holds a file name such as `after-dashboard-light` |

Every page a search engine may index. A page with `noindex` and the 404 page skip these. A page that only redirects skips every rule.

| Rule           | Fails when                                                                                                                            |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `description`  | The meta description is missing or empty                                                                                              |
| `canonical`    | `<link rel="canonical">` is missing or not an absolute URL                                                                            |
| `open-graph`   | `og:title`, `og:description`, `og:type`, `og:url` or `og:image` is missing, a URL is relative, or `og:url` differs from the canonical |
| `twitter-card` | `twitter:card` is missing                                                                                                             |
| `icon`         | No `<link rel="icon">`                                                                                                                |
| `json-ld`      | No JSON-LD block, or a block that is not valid JSON                                                                                   |

The whole build:

| Rule                 | Fails when                                                                                   |
| -------------------- | -------------------------------------------------------------------------------------------- |
| `unique-title`       | Two indexed pages share a `<title>`                                                          |
| `unique-description` | Two indexed pages share a meta description                                                   |
| `parent-route`       | `/work/krang/` exists but `/work/` has no page and no line in `_redirects`                   |
| `robots`             | `robots.txt` is missing, names no sitemap, or shuts a required crawler out of the whole site |
| `sitemap`            | No `sitemap*.xml` file at the root of the build                                              |
| `llms-txt`           | `llms.txt` is missing or does not open with a `# Name` heading                               |

The required crawlers are Googlebot, Bingbot, GPTBot, OAI-SearchBot, ChatGPT-User, ClaudeBot, Claude-SearchBot, Claude-User, PerplexityBot and Google-Extended. A crawler counts as shut out when its own group, or the `*` group if it has none, holds `Disallow: /` with no `Allow: /`.

## Limits

- It reads files, so it cannot see a host setting. A CDN rule that blocks AI crawlers still returns 403 on a build that passes. Check the live site with `curl -A GPTBot`.
- It cannot see layout. Clipped code blocks, text behind a menu and collapsed spaces need the browser checks in [agents/web-pages.md](https://github.com/cteic/foundry/blob/dev/agents/web-pages.md).
- It checks a static build. For a server-rendered app, run it on the prerendered public pages, or apply the rules by hand.

## In code

```js
import process from 'node:process';

import { run } from '@cteic/site-check';

process.exitCode = run(process.argv.slice(2), {
  cwd: process.cwd(),
  stdout: (text) => process.stdout.write(text),
  stderr: (text) => process.stderr.write(text),
});
```

## License

MIT
