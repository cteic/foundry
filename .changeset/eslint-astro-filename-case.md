---
'@cteic/eslint-config': patch
---

Turn `cteic/filename-case` off for `.astro` files. Astro components are PascalCase by convention, such as `SiteHeader.astro`, so v3 failed every Astro site on its existing components.
