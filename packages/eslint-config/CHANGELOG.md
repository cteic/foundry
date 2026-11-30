# @cteic/eslint-config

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
