# @cteic/charts

SVG charts with no runtime dependencies. The library has two layers:

| Entry point             | What it gives you                                                                               | Needs React   |
| ----------------------- | ----------------------------------------------------------------------------------------------- | ------------- |
| `@cteic/charts/core`    | Scales, ticks and SVG path strings: linear and monotone lines, areas, depth steps, sparklines   | No            |
| `@cteic/charts/diagram` | Box-and-arrow diagrams rendered to an SVG string at build time                                  | No            |
| `@cteic/charts/react`   | Components built on the core: `PriceChart`, `LineChart`, `AreaChart`, `DepthChart`, `Sparkline` | Yes, 18 or 19 |

Monotone lines use Fritsch-Carlson interpolation, so a curve never overshoots its data. A price line through 10, 30 and 25 never draws a peak above 30.

## Install

```sh
pnpm add @cteic/charts
```

## Draw a path without React

```ts
import { createLinearScale, generateLinePath } from '@cteic/charts/core';

const points = [
  { x: 0, y: 10 },
  { x: 1, y: 30 },
  { x: 2, y: 25 },
];
const scaleX = createLinearScale({ domain: [0, 2], range: [0, 300] });
const scaleY = createLinearScale({ domain: [0, 40], range: [120, 0] });

// An SVG `d` attribute: use it in a <path>, on a canvas with Path2D, or on the server.
const d = generateLinePath(points, scaleX, scaleY, 'monotone');
```

## Draw a diagram

`renderDiagramSvg` turns a spec of nodes, lanes and edges into one SVG string. It runs anywhere: an Astro page, a server route or a build script. The output has no script and makes no requests.

```ts
import { renderDiagramSvg } from '@cteic/charts/diagram';

const svg = renderDiagramSvg(
  {
    title: 'Request path',
    description:
      'A client calls the edge worker, which reads from the cache or, on a miss, the origin.',
    nodes: [
      { id: 'client', label: 'Client' },
      { id: 'edge', label: 'Edge worker', detail: ['Caches reads'], tone: 'highlight' },
      { id: 'cache', label: 'Cache' },
      { id: 'origin', label: 'Origin', tone: 'muted' },
    ],
    lanes: [['client'], ['edge'], ['cache', 'origin']],
    edges: [
      { from: 'client', to: 'edge', label: 'request' },
      { from: 'edge', to: 'cache' },
      { from: 'edge', to: 'origin', style: 'dashed', label: 'on miss' },
    ],
  },
  { idPrefix: 'request-path' }
);
```

- **Lanes** run left to right. Pass `direction: 'vertical'` to run them top to bottom, which suits narrow screens.
- **Accessibility:** the root has `role="img"` and is labelled by the spec's `title` and `description`. Write the description as the full sentence a screen reader user needs.
- **Text width is checked.** A label that would overflow its box throws at build time and names the node. Shorten the text, add a detail line, or set `width` on that node.
- **Theme** with CSS custom properties on any ancestor: `--cteic-diagram-highlight-fill`, `--cteic-diagram-edge` and the rest of `diagramCssVariables`.
- **Ids:** `idPrefix` must be unique on the page, because the arrowhead marker is referenced by id.

## Render a chart in React

```tsx
import { PriceChart, Sparkline } from '@cteic/charts/react';

export function BitcoinCard({ history }: { history: { x: number; y: number }[] }) {
  return (
    <>
      <PriceChart data={history} height={240} />
      <Sparkline data={history.map((point) => point.y)} width={100} height={32} />
    </>
  );
}
```

`PriceChart` fills its container's width and shows a crosshair and tooltip on hover. Colours default to `chartColors` and every component takes a `className`.

### Candlesticks and indicators

```tsx
import type { Candle } from '@cteic/charts/core';
import { CandlestickChart } from '@cteic/charts/react';

export function MarketChart({ candles }: { candles: Candle[] }) {
  return (
    <CandlestickChart
      data={candles}
      variant="heikin-ashi"
      bollinger
      movingAverages={[{ kind: 'ema', period: 10 }]}
      rsi
    />
  );
}
```

Pass candles in time order with timestamps in milliseconds. Use `variant="candles"` for standard OHLC candles. `bollinger` uses 20 periods and two standard deviations by default, and `rsi` adds a 14-period pane. Indicators use the original candles in either chart mode. The core entry point also exports `sma`, `ema`, `bollingerBands`, `rsi`, `macd`, `awesomeOscillator`, `acceleratorOscillator` and `dmi` for custom charts.

### Heikin Ashi with the Accelerator Oscillator and DMI

```tsx
<CandlestickChart data={candles} variant="heikin-ashi" accelerator dmi height={520} />
```

Each indicator gets its own pane under the price, and `height` covers all of them. After the gaps between panes, the price keeps at least half of the plot. On a short chart the gaps and panes shrink first.

| Pane          | What it draws                                                              | How to read the colours                                                                             |
| ------------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `accelerator` | Accelerator Oscillator bars around zero. Defaults: 5, 34 and 5 periods     | A bar takes `risingColor` when it is at or above the bar before it, `fallingColor` when it is below |
| `dmi`         | +DI, -DI and ADX lines from 0, with a dashed guide at 25. Default: 14 bars | +DI uses `plusDiColor`, -DI uses `minusDiColor`, ADX uses `adxColor`                                |

`plusDiColor` and `minusDiColor` default to the candle colours, so buyers and sellers read the same in every pane. Hover shows the open, high, low and close, plus the RSI, accelerator and DMI readings for each visible pane. A reading appears only after its indicator has warmed up, and hover leaves it out before then: the default accelerator needs 38 candles. Hover does not show Bollinger Band or moving-average values.
