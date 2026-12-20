# @cteic/charts

## 1.3.0

### Minor Changes

- d4b756d: Add `BarLineChart`: a count per day as bars, with its trailing mean as a line on the same zero-based axis.

  - `@cteic/charts/core` exports `fillDailyCounts`, `trailingMean`, `bucketDailyCounts` and `summarizeDailyCounts`. A missing day counts as zero. A mean with less than a full window behind it is flagged and divided by the days it has.
  - `bucket` adds the bars up by week or month and leaves the line a mean per day. An optional `target` draws a labelled dashed line.
  - Each bar is a button: arrow keys move along the bars, Enter chooses one, and `onSelect` reports the first and last day it covers.
  - `BarLineTable` gives the same bars as a table. `ChartMessage` is the loading, error and empty message that this chart and `SankeyChart` share.

- 2c92826: Add `SankeyChart`: weighted flows between nodes in columns.

  - `@cteic/charts/core` exports `layoutSankey`, which places nodes and returns each ribbon as an SVG path on one shared scale, plus `traceSankeyPath`, `readSankeyMark`, `layoutSankeyLabels`, `fitSankeyLabel` and `formatShare`.
  - `SankeyChart` makes every node and ribbon a button. Pointing at one or focusing it lights the whole route through it. The chart reads out its count, what it is a share of, and the percentage. A click or Enter chooses it and calls `onSelect`.
  - `SankeyTable` gives the same flows as a table. The chart includes it for screen readers and shows it with `table="visible"`.
  - Loading, error and empty states show a message in place of the drawing. A long label is shortened and its count is not.

### Patch Changes

- 482d240: Fix two faults in `SankeyChart` that a browser run showed.

  - A long label ran past the edge of the chart, or over the next column. Each label is now cut to the room beside its node. Its count is still printed in full.
  - The count beside a label had a contrast of 4.31 to 1 on a light page. It is now above 4.5 to 1.

- e5f9e91: Clip `TradingChart` price and pane legends to the plot area so long readings never cross the right price axis on narrow screens. Wrap OHLC readings onto their own row on compact viewports and widen legend row spacing to prevent crowded rows.

## 1.2.0

### Minor Changes

- b332b60: Add the Accelerator Oscillator and the Directional Movement Index.

  - `@cteic/charts/core` exports `medianPrice`, `awesomeOscillator`, `acceleratorOscillator` and `dmi`.
  - `CandlestickChart` takes `accelerator` and `dmi` props. Each draws its own pane under the price and adds its reading to the hover tooltip.
  - Accelerator bars take the rising colour when they are at or above the bar before them. `plusDiColor`, `minusDiColor` and `adxColor` set the DMI lines, and the DI lines default to the candle colours.

- 4623316: Add a log scale, a multi-line chart and a Bitcoin stock-to-flow chart.

  - `@cteic/charts/core` exports `createLogScale`, `computeLogDomain` and `logTicks`.
  - `SeriesChart` draws several lines on shared axes, linear or log, with a legend, event markers and a crosshair that reads every line.
  - `StockToFlowChart` draws the BTC price against the stock-to-flow model, with halving markers. The core exports `bitcoinSupply`, `stockToFlow`, `stockToFlowModelPrice` and `stockToFlowModelSeries`.
  - `Axis` takes an optional `ticks` prop to draw ticks as given.
  - `CandlestickChart` takes `visibleCount` to draw only the most recent candles while indicators warm up on the full data.

- 5bbcaa9: Add `TradingChart`: candles or Heikin Ashi with Bollinger Bands, volume, the Awesome Oscillator and RSI 14 preset, wheel and keyboard zoom, drag to scroll, and a crosshair that tags the price and time on the axes. The core exports `fitView`, `viewWindow`, `zoomView` and `panView`.
- 0dd8f98: Lay out the trading chart: studies, panes, price and time ticks, and the last price tag.
- 695b973: Draw the trading chart's candles, bands, panes and axes in SVG.
- 9c73eff: Read the crosshair price and the legend values for the trading chart.
- ca4334c: Add the trading chart view with legends, crosshair tags, wheel zoom and drag to scroll.
- 078ce6d: Add `fitView`, `viewWindow`, `zoomView` and `panView` to the core: the zoom and scroll rules for candle charts.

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
