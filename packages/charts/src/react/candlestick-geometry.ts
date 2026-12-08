import { computeAxisTicks, type TickData } from '../core/axis.js';
import { computeCandleGeometry, computeCandleWidth, toHeikinAshi } from '../core/candles.js';
import {
  bollingerBands,
  ema,
  generateBandPath,
  rsi,
  seriesToPoints,
  sma,
} from '../core/indicators.js';
import { generateLinePath } from '../core/line.js';
import { computeDomain, createLinearScale } from '../core/scales.js';
import { acceleratorOscillator, dmi } from '../core/trend-indicators.js';
import type { BollingerBands, Candle, DmiResult, IndicatorSeries } from '../core/types.js';
import { at } from '../utils/at.js';
import { chartColors } from '../utils/color.js';
import type { CandlestickChartProps, MovingAverageOptions } from './candlestick-chart.js';
import {
  createDmiPane,
  createOscillatorPane,
  fitPaneHeights,
  margin,
  stackPanes,
  type PaneFrame,
} from './candlestick-panes.js';

export { margin };

interface Overlay {
  key: string;
  color: string;
  series: IndicatorSeries;
}

const CANDLE_GAP_RATIO = 0.3;
const TOOLTIP_OFFSET = 8;
const TOOLTIP_SPAN = 148;

function definedValues(series: IndicatorSeries): number[] {
  return series.filter((value) => value !== null);
}

export function boundRsiHeight(rsiHeight: number, height: number): number {
  return at(fitPaneHeights([rsiHeight], height), 0);
}

export function fitCandleWidth(centres: readonly number[], plotWidth: number): number {
  const slotWidth = computeCandleWidth(centres.length, plotWidth, CANDLE_GAP_RATIO);
  let closest = Infinity;
  for (let i = 1; i < centres.length; i++) {
    const spacing = Math.abs(at(centres, i) - at(centres, i - 1));
    if (spacing > 0) closest = Math.min(closest, spacing);
  }
  if (closest === Infinity) return slotWidth;
  return Math.max(Math.min(slotWidth, closest * (1 - CANDLE_GAP_RATIO)), 1);
}

interface GeometryOptions {
  data: Candle[];
  variant: CandlestickChartProps['variant'];
  bollingerPeriod: number | undefined;
  bollingerMultiplier: number | undefined;
  movingAverages: MovingAverageOptions[];
  rsiPeriod: number | undefined;
  rsiHeight: number;
  /** Fast, slow and signal periods. Leave out to hide the pane. */
  acceleratorPeriods?: AcceleratorPeriods | undefined;
  acceleratorHeight?: number | undefined;
  /** Leave out to hide the pane. */
  dmiPeriod?: number | undefined;
  dmiHeight?: number | undefined;
  /** Draw only the last `visibleCount` candles. Indicators still warm up on the full data. */
  visibleCount?: number | undefined;
  width: number;
  height: number;
}

export interface AcceleratorPeriods {
  fastPeriod: number;
  slowPeriod: number;
  signalPeriod: number;
}

function createScales(
  candles: Candle[],
  times: number[],
  {
    bands,
    overlays,
    width,
    priceBottom,
  }: { bands: BollingerBands | null; overlays: Overlay[]; width: number; priceBottom: number }
) {
  const yValues = [
    ...candles.flatMap((candle) => [candle.high, candle.low]),
    ...(bands ? [...definedValues(bands.upper), ...definedValues(bands.lower)] : []),
    ...overlays.flatMap((overlay) => definedValues(overlay.series)),
  ];

  const first = at(times, 0);
  const last = at(times, times.length - 1);
  // Pad the x domain by half a candle so the end bodies are not clipped.
  const halfStep = (last - first) / (times.length - 1) / 2;
  const xDomain: [number, number] = [first - halfStep, last + halfStep];
  const yDomain = computeDomain(yValues, 0.05);
  const plotWidth = width - margin.left - margin.right;

  const scaleX = createLinearScale({
    domain: xDomain,
    range: [margin.left, width - margin.right],
  });
  const scaleY = createLinearScale({ domain: yDomain, range: [priceBottom, margin.top] });

  return { xDomain, yDomain, scaleX, scaleY, plotWidth };
}

type Scales = ReturnType<typeof createScales>;

function createBandLayers(times: number[], bands: BollingerBands, { scaleX, scaleY }: Scales) {
  return {
    fill: generateBandPath(times, bands, { scaleX, scaleY }),
    upper: generateLinePath(seriesToPoints(times, bands.upper), scaleX, scaleY, 'linear'),
    middle: generateLinePath(seriesToPoints(times, bands.middle), scaleX, scaleY, 'linear'),
    lower: generateLinePath(seriesToPoints(times, bands.lower), scaleX, scaleY, 'linear'),
  };
}

function createRsiPane(
  times: number[],
  series: IndicatorSeries,
  { scaleX, frame }: { scaleX: Scales['scaleX']; frame: PaneFrame }
) {
  const rsiTop = frame.top;
  const rsiBottom = frame.bottom;
  const scaleRsi = createLinearScale({ domain: [0, 100], range: [rsiBottom, rsiTop] });

  return {
    series,
    top: rsiTop,
    bottom: rsiBottom,
    scale: scaleRsi,
    path: generateLinePath(seriesToPoints(times, series), scaleX, scaleRsi, 'linear'),
  };
}

/** Work out every indicator the options ask for, from the real candles. */
function computeStudies(options: GeometryOptions) {
  const { data, bollingerPeriod, bollingerMultiplier, movingAverages } = options;
  const closes = data.map((candle) => candle.close);

  const overlays: Overlay[] = movingAverages.map((average, i) => ({
    key: `${average.kind}-${String(average.period)}-${String(i)}`,
    color: average.color ?? at(chartColors.movingAverage, i % chartColors.movingAverage.length),
    series: average.kind === 'ema' ? ema(closes, average.period) : sma(closes, average.period),
  }));

  return {
    bands:
      bollingerPeriod === undefined
        ? null
        : bollingerBands(closes, bollingerPeriod, bollingerMultiplier),
    overlays,
    rsi: options.rsiPeriod === undefined ? null : rsi(closes, options.rsiPeriod),
    accelerator:
      options.acceleratorPeriods === undefined
        ? null
        : acceleratorOscillator(data, options.acceleratorPeriods),
    dmi: options.dmiPeriod === undefined ? null : dmi(data, options.dmiPeriod),
  };
}

type Studies = ReturnType<typeof computeStudies>;

/** Keep the last `count` entries of every study, so they line up with the visible candles. */
function tailStudies(studies: Studies, count: number): Studies {
  const tail = <T>(items: T[]): T[] => items.slice(-count);
  const { bands, dmi: lines } = studies;
  return {
    bands: bands && {
      middle: tail(bands.middle),
      upper: tail(bands.upper),
      lower: tail(bands.lower),
    },
    overlays: studies.overlays.map((overlay) => ({ ...overlay, series: tail(overlay.series) })),
    rsi: studies.rsi && tail(studies.rsi),
    accelerator: studies.accelerator && tail(studies.accelerator),
    dmi: lines && {
      plusDi: tail(lines.plusDi),
      minusDi: tail(lines.minusDi),
      adx: tail(lines.adx),
    },
  };
}

/** How many candles to draw: all of them unless `visibleCount` asks for fewer. */
function resolveVisibleCount({ data, visibleCount }: GeometryOptions): number {
  if (visibleCount === undefined) return data.length;
  return Math.min(Math.max(Math.floor(visibleCount), 2), data.length);
}

/** Give each visible pane a frame under the price pane: RSI, then accelerator, then DMI. */
function layoutPanes(studies: Studies, options: GeometryOptions) {
  const slots = [
    { shown: studies.rsi !== null, height: options.rsiHeight },
    { shown: studies.accelerator !== null, height: options.acceleratorHeight ?? 0 },
    { shown: studies.dmi !== null, height: options.dmiHeight ?? 0 },
  ];
  const visible = slots.filter((slot) => slot.shown);
  const { priceBottom, frames } = stackPanes(
    visible.map((slot) => slot.height),
    options.height
  );

  let next = 0;
  const [rsiFrame, acceleratorFrame, dmiFrame] = slots.map((slot) =>
    slot.shown ? (frames[next++] ?? null) : null
  );
  return {
    priceBottom,
    rsiFrame: rsiFrame ?? null,
    acceleratorFrame: acceleratorFrame ?? null,
    dmiFrame: dmiFrame ?? null,
  };
}

function createPanes(
  times: number[],
  studies: Studies,
  { scaleX, layout }: { scaleX: Scales['scaleX']; layout: ReturnType<typeof layoutPanes> }
) {
  const { rsiFrame, acceleratorFrame, dmiFrame } = layout;
  return {
    rsi: studies.rsi && rsiFrame && createRsiPane(times, studies.rsi, { scaleX, frame: rsiFrame }),
    accelerator:
      studies.accelerator &&
      acceleratorFrame &&
      createOscillatorPane(studies.accelerator, { times, scaleX, frame: acceleratorFrame }),
    dmi: studies.dmi && dmiFrame && createDmiPane(studies.dmi, { times, scaleX, frame: dmiFrame }),
  };
}

export function createCandleChartGeometry(options: GeometryOptions) {
  const { data, variant, width } = options;
  if (data.length < 2) return null;

  // Everything is worked out on the full data, then cut to the visible tail.
  const count = resolveVisibleCount(options);
  const candles = (variant === 'heikin-ashi' ? toHeikinAshi(data) : data).slice(-count);
  const times = candles.map((candle) => candle.time);
  const studies = tailStudies(computeStudies(options), count);
  const layout = layoutPanes(studies, options);
  const { priceBottom } = layout;
  const { bands, overlays } = studies;

  const scales = createScales(candles, times, { bands, overlays, width, priceBottom });
  const { scaleX, scaleY, plotWidth } = scales;
  const bodyWidth = fitCandleWidth(times.map(scaleX), plotWidth);
  return {
    ...scales,
    priceBottom,
    bodyWidth,
    bodies: computeCandleGeometry(candles, { scaleX, scaleY, bodyWidth }),
    bands: bands && createBandLayers(times, bands, scales),
    overlays: overlays.map((overlay) => ({
      key: overlay.key,
      color: overlay.color,
      path: generateLinePath(seriesToPoints(times, overlay.series), scaleX, scaleY, 'linear'),
    })),
    ...createPanes(times, studies, { scaleX, layout }),
  };
}

export type CandleChartGeometry = NonNullable<ReturnType<typeof createCandleChartGeometry>>;

function dmiAt(result: DmiResult, index: number) {
  return {
    plusDi: result.plusDi[index] ?? null,
    minusDi: result.minusDi[index] ?? null,
    adx: result.adx[index] ?? null,
  };
}

export function getCandleHover(geometry: CandleChartGeometry | null, hoverX: number | null) {
  if (!geometry || hoverX === null) return null;
  let nearest = 0;
  let best = Infinity;
  geometry.bodies.forEach((body, i) => {
    const distance = Math.abs(body.x - hoverX);
    if (distance < best) {
      best = distance;
      nearest = i;
    }
  });
  const body = at(geometry.bodies, nearest);
  return {
    body,
    rsi: geometry.rsi?.series[nearest] ?? null,
    accelerator: geometry.accelerator?.series[nearest] ?? null,
    dmi: geometry.dmi ? dmiAt(geometry.dmi.result, nearest) : null,
  };
}

export function getTooltipPosition(centreX: number, width: number) {
  return {
    x: Math.max(Math.min(centreX + TOOLTIP_OFFSET, width - margin.right - TOOLTIP_SPAN), 0),
    y: margin.top + 20,
  };
}

interface PriceAxesFormat {
  formatTime: (value: number) => string;
  formatValue: (value: number) => string;
}

export function createPriceAxes(
  geometry: CandleChartGeometry,
  height: number,
  { formatTime, formatValue }: PriceAxesFormat
) {
  // A nice tick can fall outside the domain. Drawn, it would land in the pane below or off the plot.
  const isInside = (tick: TickData, [start, end]: [number, number]) =>
    tick.value >= start && tick.value <= end;
  return {
    margin: { ...margin, bottom: height - geometry.priceBottom },
    xTicks: computeAxisTicks(geometry.xDomain, geometry.scaleX, 6, formatTime).filter((tick) =>
      isInside(tick, geometry.xDomain)
    ),
    yTicks: computeAxisTicks(geometry.yDomain, geometry.scaleY, 5, formatValue).filter((tick) =>
      isInside(tick, geometry.yDomain)
    ),
  };
}
