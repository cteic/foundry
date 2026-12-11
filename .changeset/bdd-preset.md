---
'@cteic/playwright-config': minor
---

Add `@cteic/playwright-config/bdd`. `createPlaywrightBddConfig()` generates tests from Gherkin features with `playwright-bdd` on top of the shared defaults. It reads `e2e/features/**/*.feature` and `e2e/steps/**/*.ts`, keeps screenshots in `e2e/__screenshots__`, and fails generation when a step has no definition. `playwright-bdd` 8 or 9 is an optional peer dependency.
