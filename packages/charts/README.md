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

Pass `visibleCount` to draw only the most recent candles. The indicators are still worked out on all the data, so their panes start full instead of blank while they warm up.

### Compare lines, on a linear or log axis

```tsx
import { SeriesChart } from '@cteic/charts/react';

<SeriesChart
  series={[
    { key: 'actual', label: 'Weekly distance', data: actual },
    { key: 'plan', label: 'Plan', data: plan, dashed: true },
  ]}
  markers={[{ x: raceDay, label: 'Race' }]}
  ariaLabel="Weekly distance against the training plan"
/>;
```

`SeriesChart` draws any number of lines on shared axes with a legend, optional event markers and a crosshair that reads every line at once. A series with fewer than two plottable points is left out. The first series that remains drives the crosshair and sets the time shown in the tooltip, so if the first series is left out, the next one sets the time. Every other series reports its point nearest that position, so when the series have different timestamps a reading can come from a nearby date. Pass `scale="log"` for values that span several orders of magnitude. A log axis labels the powers of ten and skips points at or below zero.

### Flows between stages

```tsx
import { SankeyChart } from '@cteic/charts/react';

<SankeyChart
  ariaLabel="Energy from source to use, in terawatt hours"
  nodes={[
    { id: 'wind', label: 'Wind', column: 0 },
    { id: 'gas', label: 'Gas', column: 0 },
    { id: 'power', label: 'Electricity', column: 1 },
    { id: 'heat', label: 'Heat', column: 1 },
    { id: 'homes', label: 'Homes', column: 2 },
    { id: 'losses', label: 'Losses', column: 2 },
  ]}
  links={[
    { source: 'wind', target: 'power', value: 40 },
    { source: 'gas', target: 'power', value: 25 },
    { source: 'gas', target: 'heat', value: 20 },
    { source: 'power', target: 'homes', value: 50 },
    { source: 'power', target: 'losses', value: 15 },
    { source: 'heat', target: 'homes', value: 18 },
    { source: 'heat', target: 'losses', value: 2 },
  ]}
  onSelect={(selection) => {
    console.log(selection?.reading.text); // "Gas to Heat: 20 of 45 (44.4%)"
  }}
/>;
```

`SankeyChart` draws a total that splits, and whose parts split again: energy from source to use, visitors through a checkout, a budget through departments. Nodes sit in columns and ribbons join them. Every node and ribbon shares one scale, so a ribbon twice as thick carries twice as much.

- **Order is yours.** Nodes in a column stack in the order you give them, and the same input always draws the same picture. Ribbons from one node leave in the order of the nodes they reach, so two ribbons to the same column do not cross. A ribbon that skips a column can cross others.
- **Each mark is a button.** Point at a node or ribbon, or Tab to it, and the chart lights the whole route through it. It reads out the count, what it is a share of, and the percentage. A ribbon is a share of the node it leaves. A node is a share of what leaves the first column, so a node that passes on more than that reads above 100%. Click or press Enter to choose it: `onSelect` gets the mark and its reading, or `null` when the choice is cleared.
- **A table carries the same numbers.** One row per ribbon, kept off the screen for screen readers. Pass `table="visible"` to show it, which suits a narrow screen.
- **Labels never hide a count.** A long label is cut with an ellipsis and its count is printed in full. Labels of small nodes are moved apart so none overlaps.
- **Colour is not the only signal.** The chosen mark gets an outline as well as a brighter fill, and label text takes the page's text colour. Nothing animates.
- **States.** `status="loading"` and `status="error"` show a message in place of the drawing. With no link to draw, the chart shows `emptyMessage`.
- **Input it cannot draw is left out.** That is a link with a value that is zero, negative or not a number. It is also a link to a node that is not there, and a link that runs to the same or an earlier column.

Give a node a `color` to set it. Others take the next colour from `sankeyColors`.

For a drawing of your own, the core entry point exports `layoutSankey`, which returns each node's rectangle and each ribbon's SVG path, plus `traceSankeyPath`, `readSankeyMark` and `layoutSankeyLabels`.

### Counts by day, with a trailing average

```tsx
import { BarLineChart } from '@cteic/charts/react';

<BarLineChart
  ariaLabel="Deploys a day"
  barLabel="Deploys"
  data={[
    { date: '2025-03-03', count: 4 },
    { date: '2025-03-04', count: 6 },
    { date: '2025-03-07', count: 9 },
  ]}
  to="2025-03-16"
  target={{ value: 5, label: 'Goal: 5 a day' }}
  onSelect={(bar) => {
    console.log(bar); // { start: '2025-03-07', end: '2025-03-07', count: 9 }
  }}
/>;
```

`BarLineChart` draws a bar for each day and a line for the mean of the last seven days. Use it for anything counted by date: deploys, orders, support tickets, kilometres run. Dates are `YYYY-MM-DD` calendar days with no time zone. A range longer than 3,660 days throws a `RangeError`.

- **One axis, from zero.** Bars and line share it, so a bar twice as tall is twice the count and the line can be read against the bars.
- **A missing day is zero.** The chart fills every calendar day between `from` and `to`, or between the first and last date you pass. A quiet day pulls the mean down, as it should.
- **The start of the line is honest.** A day with fewer than seven days behind it gets a mean over the days there are. That stretch is drawn dotted and each reading says how many days it covers. Pass six days of data before `from` and the line is solid from the first day drawn.
- **Buckets change the bars only.** `bucket="week"` adds bars up from Monday, `bucket="month"` by calendar month. The line stays a mean per day, so weekly bars stand well above it. `onSelect` reports the first and last day of the bar chosen.
- **Each bar is a button.** Tab reaches the chart, the arrow keys move along the bars and Enter chooses one. The line under the chart reads out the bar in focus. With no bar in focus it gives the total, the peak day, the mean per calendar day and the number of days with a count.
- **A table carries the same numbers,** kept off the screen for screen readers. Pass `table="visible"` to show it.
- **States.** `status="loading"` and `status="error"` show a message in place of the drawing. With no days to draw, the chart shows `emptyMessage`.

Set the window with `windowDays`, and the names with `barLabel` and `lineLabel`. Label text takes the page's text colour. Nothing animates.

The core entry point exports the maths on its own: `fillDailyCounts`, `trailingMean`, `bucketDailyCounts` and `summarizeDailyCounts`.

### Bitcoin stock-to-flow

```tsx
import { StockToFlowChart } from '@cteic/charts/react';

<StockToFlowChart prices={dailyUsdPrices} />;
```

Pass the BTC price in USD with timestamps in milliseconds. The chart draws it on a log axis against the stock-to-flow model, with a marker at each halving.

- **Stock-to-flow** is supply divided by the coins issued over the last 365 days. The library works both out from the issuance schedule, so the chart needs no supply data. Supply is an estimate: each era's coins are spread evenly between halving dates, taken as midnight UTC on the halving day. On a halving date it is off by up to one day of issuance. Between halvings blocks do not arrive at an even rate, so the error can be larger.
- **The model line** is the 2019 fit, market value = exp(14.6) x SF ^ 3.3, divided by supply. Pass `model` to use another fit.
- **It is a historical curve fit, not a forecast.** Price has spent long periods far from the line. Say so wherever you show the chart.

The core entry point exports `bitcoinSupply`, `stockToFlow`, `stockToFlowModelPrice` and `stockToFlowModelSeries`, plus `createLogScale`, `computeLogDomain` and `logTicks` for custom charts.

### Trading chart

```tsx
import { TradingChart } from '@cteic/charts/react';

<TradingChart data={candles} variant="heikin-ashi" title="BTC/USD" height={600} />;
```

`TradingChart` is a full-width trading view in the style of an exchange chart. It shows these studies by default:

| Study              | Where                                                                                      |
| ------------------ | ------------------------------------------------------------------------------------------ |
| Bollinger Bands    | Over the price: 20 periods, 2 standard deviations                                          |
| Volume             | Own pane, bars coloured by candle, with a 20-period average. Needs `volume` on the candles |
| Awesome Oscillator | Own pane, bars coloured by whether they rose or fell                                       |
| RSI 14             | Own pane, with the 30 to 70 band shaded                                                    |

Turn a study off with `studies={{ volume: false }}`.

- **Zoom:** scroll the wheel over the chart, press `+` or `-`, or use the buttons. Zoom keeps the candle under the pointer in place.
- **Scroll back in time:** drag the chart, or press the arrow keys.
- **Back to the latest candle:** double-click, press `Home`, or use the reset button. While the view ends at the latest candle, new candles scroll into view.
- **Crosshair:** follows the pointer and tags the price on the right axis and the time on the bottom axis. The legends show the values of the candle under the pointer, or the latest candle.

The chart starts with the latest 120 candles (`initialVisibleCount`). Pass more history than that: the studies are worked out on all of it, so you can zoom out to see more, and the panes start full.

The core entry point exports `fitView`, `viewWindow`, `zoomView` and `panView` for custom charts that need the same zoom and scroll rules.
