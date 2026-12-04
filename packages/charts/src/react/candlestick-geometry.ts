import { computeAxisTicks } from '../core/axis.js';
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
import type { BollingerBands, Candle, IndicatorSeries } from '../core/types.js';
import { at } from '../utils/at.js';
import { chartColors } from '../utils/color.js';
import type { CandlestickChartProps, MovingAverageOptions } from './candlestick-chart.js';

interface Overlay {
  key: string;
  color: string;
  series: IndicatorSeries;
}

export const margin = { top: 16, right: 16, bottom: 28, left: 64 };
const PANE_GAP = 12;
const CANDLE_GAP_RATIO = 0.3;
const TOOLTIP_OFFSET = 8;
const TOOLTIP_SPAN = 148;

function definedValues(series: IndicatorSeries): number[] {
  return series.filter((value) => value !== null);
}

export function boundRsiHeight(rsiHeight: number, height: number): number {
  const available = height - margin.top - margin.bottom - PANE_GAP;
  return Math.max(Math.min(rsiHeight, available / 2), 0);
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
  width: number;
  height: number;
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
  { scaleX, priceBottom, height }: { scaleX: Scales['scaleX']; priceBottom: number; height: number }
) {
  const rsiTop = priceBottom + PANE_GAP;
  const rsiBottom = height - margin.bottom;
  const scaleRsi = createLinearScale({ domain: [0, 100], range: [rsiBottom, rsiTop] });

  return {
    series,
    top: rsiTop,
    bottom: rsiBottom,
    scale: scaleRsi,
    path: generateLinePath(seriesToPoints(times, series), scaleX, scaleRsi, 'linear'),
  };
}

export function createCandleChartGeometry(options: GeometryOptions) {
  const {
    data,
    variant,
    bollingerPeriod,
    bollingerMultiplier,
    movingAverages,
    rsiPeriod,
    rsiHeight,
    width,
    height,
  } = options;
  if (data.length < 2) return null;

  const candles = variant === 'heikin-ashi' ? toHeikinAshi(data) : data;
  const times = data.map((candle) => candle.time);
  const closes = data.map((candle) => candle.close);

  const bands =
    bollingerPeriod === undefined
      ? null
      : bollingerBands(closes, bollingerPeriod, bollingerMultiplier);
  const overlays: Overlay[] = movingAverages.map((average, i) => ({
    key: `${average.kind}-${String(average.period)}-${String(i)}`,
    color: average.color ?? at(chartColors.movingAverage, i % chartColors.movingAverage.length),
    series: average.kind === 'ema' ? ema(closes, average.period) : sma(closes, average.period),
  }));
  const rsiSeries = rsiPeriod === undefined ? null : rsi(closes, rsiPeriod);

  const priceBottom =
    height - margin.bottom - (rsiSeries ? boundRsiHeight(rsiHeight, height) + PANE_GAP : 0);

  const scales = createScales(candles, times, { bands, overlays, width, priceBottom });
  const { scaleX, scaleY, plotWidth } = scales;
  return {
    ...scales,
    priceBottom,
    bodies: computeCandleGeometry(candles, {
      scaleX,
      scaleY,
      bodyWidth: fitCandleWidth(times.map(scaleX), plotWidth),
    }),
    bands: bands && createBandLayers(times, bands, scales),
    overlays: overlays.map((overlay) => ({
      key: overlay.key,
      color: overlay.color,
      path: generateLinePath(seriesToPoints(times, overlay.series), scaleX, scaleY, 'linear'),
    })),

    rsi: rsiSeries && createRsiPane(times, rsiSeries, { scaleX, priceBottom, height }),
  };
}

export type CandleChartGeometry = NonNullable<ReturnType<typeof createCandleChartGeometry>>;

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
  return {
    margin: { ...margin, bottom: height - geometry.priceBottom },
    xTicks: computeAxisTicks(geometry.xDomain, geometry.scaleX, 6, formatTime),
    yTicks: computeAxisTicks(geometry.yDomain, geometry.scaleY, 5, formatValue),
  };
}
