# @cteic/eslint-config

## 3.1.0

### Minor Changes

- f3050ee: Allow an empty object pattern as a function parameter. Playwright fixtures and `playwright-bdd` steps must destructure their first parameter, so `({}, use)` is how one that needs no fixtures is written. Empty patterns anywhere else are still errors.

## 3.0.2

### Patch Changes

- 67d7e9c: Turn `cteic/filename-case` off for `.astro` files. Astro components are PascalCase by convention, such as `SiteHeader.astro`, so v3 failed every Astro site on its existing components.

## 3.0.1

### Patch Changes

- be9be4d: `@cteic/eslint-config`: the React preset now parses JSX in `.js` and `.jsx` files instead of failing on them.

  `@cteic/posthog`: `webOptions` turns automatic pageleave capture off and masks every URL and path property the SDK adds, such as `$pathname` and `$prev_pageview_pathname`, and `sanitizePath` masks every matching segment when a custom pattern has the `g` or `y` flag.

## 3.0.0

### Major Changes

- 3ed32de: Add accessibility lint rules to the React preset. `@cteic/eslint-config/react` now runs every `eslint-plugin-jsx-a11y-x` rule in its strict set, plus `control-has-associated-label`, `no-aria-hidden-on-focusable` and `prefer-tag-over-role`, all at `error`. They catch missing labels and alt text, invalid ARIA attributes and roles, click handlers without keyboard support, `autoFocus`, and a `role` used where a native element exists.

  To adopt it, fix the markup each rule reports. The plugin installs with this package.

### Patch Changes

- 6b83b57: Relicense from AGPL-3.0-only to MIT. Earlier versions keep the licence they were published with.

## 2.0.0

### Major Changes

- 48b55e8: Enforce clean code limits as errors: 300 lines per file (500 for tests), 50 lines per function, 3 parameters, complexity 10 and nesting 3. Generated files are exempt. Add naming rules: kebab-case file names, PascalCase types with no `I` prefix, and `is`, `has`, `should`, `can`, `did`, `will`, `was`, `are` or `does` prefixes on boolean variables.

  To adopt it, list each file already over a size limit in the new `oversized` option of `createConfig`. The size rules skip those files only. Rename the booleans and files the naming rules report.

### Minor Changes

- d7d2e95: Add an opt-in React preset at `@cteic/eslint-config/react`. `react()` turns on the Rules of Hooks and the React Compiler rules from `eslint-plugin-react-hooks`, all at `error`. Install `eslint-plugin-react-hooks` in the app to use it.

## 1.0.1

### Patch Changes

- edf5d2b: Publish from CI with npm provenance, so each version links to the build that produced it.

## 1.0.0

### Major Changes

- cbd1578: First release of the shared config packages.
