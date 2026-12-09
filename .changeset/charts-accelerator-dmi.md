---
'@cteic/charts': minor
---

Add the Accelerator Oscillator and the Directional Movement Index.

- `@cteic/charts/core` exports `medianPrice`, `awesomeOscillator`, `acceleratorOscillator` and `dmi`.
- `CandlestickChart` takes `accelerator` and `dmi` props. Each draws its own pane under the price and adds its reading to the hover tooltip.
- Accelerator bars take the rising colour when they are at or above the bar before them. `plusDiColor`, `minusDiColor` and `adxColor` set the DMI lines, and the DI lines default to the candle colours.
