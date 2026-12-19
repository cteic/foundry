# @cteic/playwright-config

## 1.2.0

### Minor Changes

- f3050ee: Add `@cteic/playwright-config/bdd`. `createPlaywrightBddConfig()` configures Playwright and `playwright-bdd` on top of the shared defaults. It does not generate tests: run `bddgen` before `playwright test`, for example `bddgen && playwright test`. The config reads `e2e/features/**/*.feature` and `e2e/steps/**/*.ts`, and keeps screenshots in `e2e/__screenshots__`. `bddgen` fails when a step has no definition. `playwright-bdd` 8 or 9 is an optional peer dependency.

## 1.1.0

### Minor Changes

- 0c1166d: Add `@cteic/playwright-config/a11y`: `expectNoA11yViolations(page)` runs axe with the WCAG 2.2 AA and best-practice tags and fails with one line per violated rule. `@axe-core/playwright` is an optional peer dependency, needed only for this entry point.

### Patch Changes

- 6b83b57: Relicense from AGPL-3.0-only to MIT. Earlier versions keep the licence they were published with.

## 1.0.1

### Patch Changes

- edf5d2b: Publish from CI with npm provenance, so each version links to the build that produced it.

## 1.0.0

### Major Changes

- cbd1578: First release of the shared config packages.
