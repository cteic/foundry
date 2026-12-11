# Agent instructions

A static marketing site in Astro, started from cteic/foundry's `templates/marketing-site`.

## Quality bar

Every page scores Lighthouse 100 for accessibility, best practices and SEO, at least 95 for performance, has zero axe WCAG 2.2 AA violations, and stays under 16 kB gzipped before images. https://github.com/cteic/foundry/blob/dev/docs/product-playbook.md explains each target and the techniques that reach it. Do not restate it here.

## Commands

```sh
pnpm dev             # astro dev
pnpm build           # astro build
pnpm format          # prettier --write
pnpm lint            # astro sync, then eslint
pnpm typecheck       # astro check
pnpm test            # vitest
pnpm size            # page weight against the budget (run after build)
pnpm test:e2e        # playwright: pages, accessibility, PWA
```

## PR standards

Follow https://github.com/cteic/foundry/blob/dev/agents/pr-standards.md for every PR. Do not restate it here.

## Clean code

Follow https://github.com/cteic/foundry/blob/dev/agents/clean-code.md for every file. Do not restate it here.

## Decision records

Follow https://github.com/cteic/foundry/blob/dev/agents/decision-records.md to decide when a change needs an RFC or an ADR. Do not restate it here.

## Testing

Follow https://github.com/cteic/foundry/blob/dev/agents/testing.md for every test. Do not restate it here.
