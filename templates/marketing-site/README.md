# Marketing site

A static marketing site that meets the cteic quality bar on day one: Lighthouse 100, zero axe WCAG 2.2 AA violations, under 16 kB per page before images, and installable as a PWA.

## Start

```sh
pnpm dlx degit cteic/foundry/templates/marketing-site my-site
cd my-site
git init
pnpm install
pnpm exec playwright install chromium
pnpm build && pnpm size && pnpm test:e2e
```

`.github/workflows/pr-clean.yml` sets `claude-settings: false`, because the template has no `.claude/settings.json`. If the site adds one with the keys from foundry's `claude/settings.json`, remove the `with:` key and the `claude-settings: false` line under it, so the check covers it.

Commit `pnpm-lock.yaml` after the first install: CI installs with `--frozen-lockfile`. The template requires the published `@cteic/page-weight` 1.x and `@cteic/playwright-config` 1.1 or later. A local tarball smoke test does not verify that those releases are available on npm.

## Make it yours

| File                                          | Change                                                                                   |
| --------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `src/consts.ts`                               | Name, URL, description, organization, contact address                                    |
| `astro.config.mjs`                            | `site`, the manifest names and colours                                                   |
| `src/styles/tokens.css`                       | Brand colours. Measure each text colour's contrast and update its comment                |
| `src/pages/index.astro`                       | The hero promise and the sections                                                        |
| `src/content/work/`                           | Replace `example.md` with real case studies, and the paths in `deploy.yml` and the tests |
| `public/favicon.svg`, `public/img/icon-*.png` | Your icons. Keep the 192 and 512 px PNGs, or the site is no longer installable           |
| `.github/workflows/deploy.yml`                | `project-name`, plus the two Cloudflare secrets in the repo settings                     |
| `docs/adr/`                                   | Keep `0001` while the site stays on Astro. Record your own decisions from `0002`         |

## Deploy

`deploy.yml` handles both kinds of deploy through Foundry's `pages-deploy.yml`:

- **Same-repository pull request:** a Cloudflare Pages preview on `pr-<number>`, then Lighthouse against it. The PR gets a comment with the scores.
- **Push to `main`:** production. Set `main` as the production branch of the Pages project, and point your domain at the project in the Cloudflare dashboard. The workflow checks the live Cloudflare setting before attempting either kind of deployment.

If a workflow stops during deployment, check the project's deployment history in Cloudflare before retrying or rolling back. Cancelling a GitHub run does not undo a publication already accepted by Pages.

## Add a hero image

The template has no hero photo, because the fastest image is none. To add one, follow the hero row in the playbook's speed table: a `<picture>` with AVIF and WebP at 640, 1024 and 1300 px, `fetchpriority="high"`, and `alt=""` when it is decoration.
