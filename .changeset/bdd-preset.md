---
'@cteic/playwright-config': minor
---

Add `@cteic/playwright-config/bdd`. `createPlaywrightBddConfig()` configures Playwright and `playwright-bdd` on top of the shared defaults. It does not generate tests: run `bddgen` before `playwright test`, for example `bddgen && playwright test`. The config reads `e2e/features/**/*.feature` and `e2e/steps/**/*.ts`, and keeps screenshots in `e2e/__screenshots__`. `bddgen` fails when a step has no definition. `playwright-bdd` 8 or 9 is an optional peer dependency.
