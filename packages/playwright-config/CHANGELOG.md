# @cteic/playwright-config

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
