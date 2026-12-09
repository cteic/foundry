---
'@cteic/charts': minor
---

Add a log scale, a multi-line chart and a Bitcoin stock-to-flow chart.

- `@cteic/charts/core` exports `createLogScale`, `computeLogDomain` and `logTicks`.
- `SeriesChart` draws several lines on shared axes, linear or log, with a legend, event markers and a crosshair that reads every line.
- `StockToFlowChart` draws the BTC price against the stock-to-flow model, with halving markers. The core exports `bitcoinSupply`, `stockToFlow`, `stockToFlowModelPrice` and `stockToFlowModelSeries`.
- `Axis` takes an optional `ticks` prop to draw ticks as given.
- `CandlestickChart` takes `visibleCount` to draw only the most recent candles while indicators warm up on the full data.
