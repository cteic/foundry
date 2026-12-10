---
'@cteic/eslint-config': minor
---

Allow an empty object pattern as a function parameter. Playwright fixtures and `playwright-bdd` steps must destructure their first parameter, so `({}, use)` is how one that needs no fixtures is written. Empty patterns anywhere else are still errors.
