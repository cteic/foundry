---
'@cteic/playwright-config': minor
---

Add `@cteic/playwright-config/a11y`: `expectNoA11yViolations(page)` runs axe with the WCAG 2.2 AA and best-practice tags and fails with one line per violated rule. `@axe-core/playwright` is an optional peer dependency, needed only for this entry point.
