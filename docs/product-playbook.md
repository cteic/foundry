# Product playbook

Every cteic product starts from Foundry and ships at the same quality bar on day one. This page sets that bar, shows the techniques that reach it, and lists what a new repo adopts in its first hour.

A product here is either a **marketing site** (static pages that explain and sell a product, such as cteic.ie) or an **app** (the product itself, such as SimplyFPL or Stackr). Both meet the bar below. Where they differ, the page says so.

The reference implementation is cteic.ie. Its rebuild in December 2026 took the home page from a Lighthouse performance score of 75 to 100 and its largest paint on a simulated phone from 11.4 s to 1.8 s. The numbers on this page come from that work.

## The quality bar

| Measure                                          | Target                                 | Enforced by                                  |
| ------------------------------------------------ | -------------------------------------- | -------------------------------------------- |
| Lighthouse accessibility, best practices and SEO | 100 on every page, mobile and desktop  | `lighthouse.yml` against a preview deploy    |
| Lighthouse performance                           | 100 locally, at least 95 in CI         | `lighthouse.yml`                             |
| Largest Contentful Paint, simulated mobile       | 2.5 s or less                          | `lighthouse.yml`                             |
| Cumulative Layout Shift                          | 0.05 or less                           | `lighthouse.yml`                             |
| Total Blocking Time                              | 100 ms or less                         | `lighthouse.yml`                             |
| WCAG 2.2 AA violations found by axe              | Zero on every page                     | An axe scan in the end-to-end suite          |
| Page weight before images (marketing site)       | 16 kB gzipped per page                 | `bundle-size.yml` with a page weight script  |
| First-load JavaScript per route (app)            | A budget set from a measured baseline  | `bundle-size.yml` with the app's own script  |
| Installable as a PWA                             | Manifest linked, service worker active | An end-to-end test that waits for the worker |
| Format, lint, typecheck, tests, build            | All pass                               | `checks.yml`                                 |
| No coding tool credit, no em dash in PR prose    | None                                   | `pr-clean.yml`                               |
| Commit messages and PR titles                    | Conventional Commits                   | `commit-check.yml`                           |

Performance is held at 95 in CI, not 100, because a shared runner's score moves a few points between runs of one commit. The other three categories do not depend on the machine, so they stay at 100.

Lighthouse cannot judge text drawn over a photo, and axe cannot either. Check hero text against its image by eye on a phone and on a desktop before each release.

## Start a new product

| Step | Do this                                                                                                                            | Where it is explained                      |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| 1    | Extend the config presets: TypeScript, ESLint, Prettier, Vitest, Playwright, commitlint                                            | [README](../README.md#config-packages)     |
| 2    | Copy the install policy into `pnpm-workspace.yaml` and add the Renovate preset                                                     | [install-policy.md](install-policy.md)     |
| 3    | Call `checks.yml`, `commit-check.yml`, `pr-clean.yml`, `bundle-size.yml`, `pages-deploy.yml` and `lighthouse.yml`, pinned to a SHA | [measurement.md](measurement.md)           |
| 4    | Link the agent rules from the repo's `CLAUDE.md`                                                                                   | [agents/README.md](../agents/README.md)    |
| 5    | Copy the RFC and ADR templates, write the first ADR and call `decision-records.yml`                                                | [decision-records.md](decision-records.md) |
| 6    | Apply the techniques below and add the axe scan before the first feature                                                           | This page                                  |

A marketing site starts from `templates/marketing-site`, which has done steps 1 to 6 already, except the `decision-records.yml` call in step 5 (see [The starter](#the-starter)). An app starts from its framework's generator, then takes steps 1 to 6.

## Techniques

Each technique below names the problem it removes and what it measured on cteic.ie.

### Speed

| Technique                                                                                             | Removes                                   | cteic.ie                                                       |
| ----------------------------------------------------------------------------------------------------- | ----------------------------------------- | -------------------------------------------------------------- |
| One hero image as `<picture>`: AVIF, then WebP, at 640, 1024 and 1300 px, with `fetchpriority="high"` | A full-size JPEG as a CSS background      | 34 kB on a phone, down from 1.4 MB                             |
| No carousel. One message, one image                                                                   | A second hero image and a moving element  | 2.4 MB of JPEG removed                                         |
| Self-host the font from `@fontsource-variable`, preload the Latin subset only                         | A render-blocking request to Google Fonts | Lighthouse put the blocking cost at 780 ms on simulated mobile |
| Inline the CSS (`build.inlineStylesheets: 'always'` in Astro)                                         | A stylesheet request before first paint   | First paint 1.5 s to 0.6 s, with the font change above         |
| `width`, `height`, `loading="lazy"` and `decoding="async"` on every image below the fold              | Layout shift and wasted bandwidth         | Layout shift 0 on every page                                   |
| Render diagrams and charts at build time with `@cteic/charts`                                         | A client-side charting library            | No JavaScript shipped for the Krang diagram                    |
| Convert screenshots to WebP at the size they display                                                  | PNG screenshots at 2x retina size         | 268 kB for eight case study images, down from 2.2 MB           |

An app follows the same image and font rules. Its own extra rule: no client framework on a route that does not need interaction. A server-rendered page with one small interactive island ships a fraction of the JavaScript of a fully client-rendered page.

### Accessibility

| Technique                                                                                                     | Example                                                                           |
| ------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Pick colours by measured contrast, not by eye. Keep a text accent for light backgrounds and one for dark ones | Brand green `#9acd32` measures 1.9:1 on white. Text accents use `#3f6212` (7.1:1) |
| One `<main id="main">` per page and a skip link to it as the first focusable element                          | The first Tab press on cteic.ie lands on "Skip to content"                        |
| Exactly one `h1` per page, then headings in order                                                             | The hero heading is the page's `h1`                                               |
| A visible focus outline on every interactive element (`:focus-visible`)                                       | A 3 px accent outline with a 3 px offset                                          |
| Nothing moves on its own for more than 5 seconds, and motion stops under `prefers-reduced-motion`             | The rotating carousel failed WCAG 2.2.2. It was removed                           |
| Decorative images get `alt=""`. Diagrams get `role="img"` plus a full-sentence description                    | `@cteic/charts/diagram` writes `<title>` and `<desc>` from the spec               |
| A link inside text is underlined, not only coloured                                                           | Hero and body links carry an underline                                            |

Run the axe scan on every page in the end-to-end suite, with the tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa` and `best-practice`. Add one run at 375 px wide, because contrast and overlap failures often show only on a phone.

### Search and sharing

Every page carries a canonical link, a description, Open Graph tags and one JSON-LD graph. The site-wide nodes are an `Organization` (or a `Person` for a personal site) and a `WebSite`. A case study adds an `Article` and a `BreadcrumbList`. Build the graph in a typed module, not in markup, so a unit test can check its shape.

## PWAs

Make every product a PWA. A visitor's second load comes from the device, the site works offline, and a phone can install it to the home screen. What differs between products is what the service worker stores.

| Product                               | Precache                                 | Runtime cache                                               |
| ------------------------------------- | ---------------------------------------- | ----------------------------------------------------------- |
| Marketing site                        | HTML, CSS, JS, the Latin font, the logos | Images, cache first, 30 days, at most 60 entries            |
| App that reads public data            | The app shell                            | Data network first, with the cached copy as the fallback    |
| App with live data, such as match day | The app shell                            | Live data never cached. Show the shell and an offline state |
| App behind a login                    | The app shell                            | Never cache a response that holds personal data             |

Three rules, each learned on cteic.ie:

1. **Wire it up and test it.** From February to December 2026, cteic.ie built a manifest and a service worker, but no page linked one or registered the other, so the site could never be installed. Include `virtual:pwa-info` in the layout and add an end-to-end test that waits for `navigator.serviceWorker.ready`.
2. **Precache the shell, not the media.** A pattern such as `**/*.{png,jpg}` made every first visit download 2.4 MB of images in the background. List what to precache by name, and leave images to the runtime cache.
3. **Precache one font subset.** A variable font package ships ten subsets. Precaching all of them cost 240 kB. Name the Latin file only.

## Diagrams

Explain a product's architecture with a diagram, drawn with `@cteic/charts/diagram`. It renders at build time, so the page gets SVG and no JavaScript. Give each diagram:

- a `title` and a full-sentence `description`, which a screen reader reads in place of the boxes;
- a caption that states the point the diagram makes, in one or two sentences;
- a second, vertical layout for phones, shown below 640 px, so text stays at 90% of its size or more on a 375 px screen;
- one highlight tone, for the part the product owns, and a legend in the caption for anything dashed.

A label that would overflow its box fails the build and names the node. Shorten it, or give that node its own `width`.

## The starter

### `templates/marketing-site`

An Astro site that already meets the quality bar. Start a new marketing site with:

```sh
pnpm dlx degit cteic/foundry/templates/marketing-site my-site
```

Then change the content, the colours and the domain: the template's README lists each file. Its own build scores Lighthouse 100 in all four categories on mobile and desktop, and its pages weigh 4 to 5 kB gzipped before the font.

| Path                            | Holds                                                                           |
| ------------------------------- | ------------------------------------------------------------------------------- |
| `src/layouts/base-layout.astro` | Canonical, Open Graph, JSON-LD graph, font preload, PWA registration, skip link |
| `src/lib/structured-data.ts`    | Typed JSON-LD builders with unit tests                                          |
| `src/lib/work.ts`               | The case study schema, shared with every product site                           |
| `src/styles/tokens.css`         | Colour tokens with each contrast ratio written beside it                        |
| `astro.config.mjs`              | Inlined CSS, PWA with a named precache list and an image runtime cache          |
| `pnpm-workspace.yaml`           | The install policy, with each exclusion and approved build script explained     |
| `lighthouserc.json`             | The budgets from [The quality bar](#the-quality-bar)                            |
| `tests/e2e/a11y.spec.ts`        | The axe scan of every page, plus a 375 px run and a skip link check             |
| `tests/e2e/pwa.spec.ts`         | Manifest linked, service worker active                                          |
| `.github/workflows/`            | Checks, commit check, PR clean, page weight, and deploy plus Lighthouse         |

Foundry's CI runs `pnpm test:template` on every pull request. It packs this commit's `@cteic` packages, copies the template out of the repo, installs it on its own and runs every check it ships with, end-to-end tests included. A preset change that would break a new site fails in Foundry before it is published.

### Shared, not copied

Four pieces that every product would otherwise copy live in Foundry, so a fix lands once.

| Piece                                | What it does                                                                                                        |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| `@cteic/page-weight`                 | CLI that measures each page's gzipped HTML, CSS and JS against a budget, for `bundle-size.yml`                      |
| `@cteic/site-check`                  | CLI that fails a static build on missing discovery tags, unnamed links, 404 parent routes and a closed `robots.txt` |
| `.github/workflows/pages-deploy.yml` | Builds and deploys to Cloudflare Pages, and outputs the deploy's URL for `lighthouse.yml`                           |
| `@cteic/playwright-config/a11y`      | `expectNoA11yViolations(page)`: axe with the WCAG 2.2 AA tags, one line per violated rule                           |

## Deploy to production

`pages-deploy.yml` handles previews and production with one workflow. The branch decides which:

| Event                         | Deploy                                                    |
| ----------------------------- | --------------------------------------------------------- |
| Pull request                  | A preview at its own URL, then Lighthouse runs against it |
| Push to the production branch | Production, at the Pages project's domain                 |

To go live, once per product:

1. Create the Pages project in the Cloudflare dashboard and set its production branch.
2. Add `CLOUDFLARE_API_TOKEN` (with Pages edit permission) and `CLOUDFLARE_ACCOUNT_ID` as repository secrets.
3. Point the domain at the project under the project's custom domains.

After that, merging a pull request is the release. To roll back, promote an earlier deploy in the Pages dashboard.

## Not built yet

An app starter for Next.js or Expo. Each app framework has its own generator, and SimplyFPL, Stackr and Tonnta already show three different shapes. Write the app starter after the marketing site template has been used once for a real launch.

## Decisions

Agreed in December 2026.

| Decision                          | Choice                                                                                          |
| --------------------------------- | ----------------------------------------------------------------------------------------------- |
| How a new site starts             | A template folder copied with `degit`. A `create-cteic` CLI waits until there are two templates |
| Shared pieces                     | Foundry packages and a workflow, as in [Shared, not copied](#shared-not-copied)                 |
| Lighthouse performance gate in CI | 95, with the other three categories at 100                                                      |
| Default font                      | Self-hosted Open Sans variable, Latin subset                                                    |
| Deploy host                       | Cloudflare Pages, for previews and production                                                   |
