# @cteic/charts

## 1.1.1

### Patch Changes

- 6ffd8dd: Stop publishing the compiled React component tests in `dist`.

## 1.1.0

### Minor Changes

- 85fc566: Add a candlestick chart with standard and Heikin Ashi candles, Bollinger Bands, moving averages and an RSI pane. Expose Heikin Ashi, Bollinger Bands, SMA, EMA, RSI and MACD calculations through the core entry point.
- 9bcbc67: Add `@cteic/charts/diagram`: box-and-arrow diagrams rendered to an accessible SVG string with no runtime dependencies. React is now an optional peer dependency, since only `@cteic/charts/react` needs it.

### Patch Changes

- 6b83b57: Relicense from AGPL-3.0-only to MIT. Earlier versions keep the licence they were published with.

## 1.0.1

### Patch Changes

- e0a8d1c: Publish from CI with npm provenance, so each version links to the build that produced it.

## 1.0.0

### Major Changes

- 6d8749b: Add `@cteic/charts`: dependency-free SVG chart maths in `./core` and React chart components in `./react`.
