import { computeAxisTicks, type TickData } from '../core/axis.js';
import { computeCandleGeometry } from '../core/candles.js';
import { generateBandPath, seriesToPoints } from '../core/indicators.js';
import { generateLinePath } from '../core/line.js';
import { computeDomain, createLinearScale } from '../core/scales.js';
import type { IndicatorSeries } from '../core/types.js';
import type { ViewWindow } from '../core/viewport.js';
import { at } from '../utils/at.js';
import { clamp } from '../utils/clamp.js';
import { createOscillatorPane, type PaneFrame } from './candlestick-panes.js';
import type { TradingStudies } from './trading-chart-studies.js';

export const tradingMargin = { top: 8, right: 72, bottom: 24, left: 8 };
export const RSI_UPPER = 70;
export const RSI_LOWER = 30;
export const DEFAULT_TRADING_PANE_HEIGHT = 80;

const PANE_GAP = 8;
const BODY_RATIO = 0.7;
const PRICE_PADDING = 0.06;
const VOLUME_HEADROOM = 1.15;
const PRICE_TICK_COUNT = 6;
const TIME_TICK_COUNT = 6;

type Scale = (value: number) => number;

export interface TradingGeometryOptions {
  studies: TradingStudies;
  window: ViewWindow;
  width: number;
  height: number;
  paneHeight?: number;
  formatValue: (value: number) => string;
  formatTime: (value: number) => string;
}

function definedValues(series: IndicatorSeries): number[] {
  return series.filter((value) => value !== null);
}

export function stackTradingPanes(count: number, { height, paneHeight }: TradingLayoutSize) {
  const plot = Math.max(height - tradingMargin.top - tradingMargin.bottom, 0);
  const gap = count === 0 ? 0 : Math.min(PANE_GAP, plot / (4 * count));
  const budget = Math.max((plot - count * gap) / 2, 0);
  const each = count === 0 ? 0 : Math.min(paneHeight, budget / count);
  const priceBottom = tradingMargin.top + plot - count * (each + gap);
  const frames: PaneFrame[] = Array.from({ length: count }, (_, i) => {
    const top = priceBottom + gap + i * (each + gap);
    return { top, bottom: top + each };
  });
  return { priceBottom, frames };
}

interface TradingLayoutSize {
  height: number;
  paneHeight: number;
}

function slice<T>(series: readonly T[], { start, end }: ViewWindow): T[] {
  return series.slice(start, end);
}

function indexScale({ start, end }: ViewWindow, width: number): Scale {
  const base = createLinearScale({
    domain: [start, end],
    range: [tradingMargin.left, width - tradingMargin.right],
  });
  return (index) => base(index + 0.5);
}

export function priceDomain(values: number[]): [number, number] {
  const [low, high] = computeDomain(values);
  if (low !== high) return computeDomain(values, PRICE_PADDING);
  const pad = Math.abs(low) * PRICE_PADDING || 1;
  return [low - pad, high + pad];
}

function priceScale(options: TradingGeometryOptions, priceBottom: number) {
  const { studies, window } = options;
  const visible = slice(studies.candles, window);
  const bands = studies.bands;
  const values = [
    ...visible.flatMap((candle) => [candle.high, candle.low]),
    ...(bands
      ? [...definedValues(slice(bands.upper, window)), ...definedValues(slice(bands.lower, window))]
      : []),
  ];
  const domain = priceDomain(values);
  return { domain, scaleY: createLinearScale({ domain, range: [priceBottom, tradingMargin.top] }) };
}

function bandLayers(
  options: TradingGeometryOptions,
  indices: number[],
  scales: { scaleX: Scale; scaleY: Scale }
) {
  const { bands } = options.studies;
  if (!bands) return null;
  const line = (series: IndicatorSeries) =>
    generateLinePath(
      seriesToPoints(indices, slice(series, options.window)),
      scales.scaleX,
      scales.scaleY,
      'linear'
    );
  return {
    fill: generateBandPath(
      indices,
      { upper: slice(bands.upper, options.window), lower: slice(bands.lower, options.window) },
      scales
    ),
    upper: line(bands.upper),
    middle: line(bands.middle),
    lower: line(bands.lower),
  };
}

interface PaneInput {
  options: TradingGeometryOptions;
  indices: number[];
  scaleX: Scale;
  frame: PaneFrame;
}

function volumePane({ options, indices, scaleX, frame }: PaneInput, rising: boolean[]) {
  const { volume, volumeAverage } = options.studies;
  if (!volume) return null;
  const visible = slice(volume, options.window);
  const visibleAverage = volumeAverage ? definedValues(slice(volumeAverage, options.window)) : [];
  const peak = [...visible, ...visibleAverage].reduce((max, value) => Math.max(max, value), 0) || 1;
  const scale = createLinearScale({
    domain: [0, peak * VOLUME_HEADROOM],
    range: [frame.bottom, frame.top],
  });
  return {
    ...frame,
    bars: visible.map((value, k) => ({
      index: at(indices, k),
      x: scaleX(at(indices, k)),
      y: scale(value),
      height: frame.bottom - scale(value),
      rising: rising[k] ?? true,
    })),
    averagePath: volumeAverage
      ? generateLinePath(
          seriesToPoints(indices, slice(volumeAverage, options.window)),
          scaleX,
          scale,
          'linear'
        )
      : '',
  };
}

function awesomePane({ options, indices, scaleX, frame }: PaneInput) {
  const { awesome } = options.studies;
  if (!awesome) return null;
  const previousValue =
    options.window.start > 0 ? (awesome[options.window.start - 1] ?? null) : null;
  return createOscillatorPane(slice(awesome, options.window), {
    times: indices,
    scaleX,
    frame,
    previousValue,
  });
}

function rsiPane({ options, indices, scaleX, frame }: PaneInput) {
  const { rsi } = options.studies;
  if (!rsi) return null;
  const scale = createLinearScale({ domain: [0, 100], range: [frame.bottom, frame.top] });
  return {
    ...frame,
    upperY: scale(RSI_UPPER),
    lowerY: scale(RSI_LOWER),
    path: generateLinePath(
      seriesToPoints(indices, slice(rsi, options.window)),
      scaleX,
      scale,
      'linear'
    ),
  };
}

function timeTicks(options: TradingGeometryOptions, scaleX: Scale): TickData[] {
  const { start, end } = options.window;
  const step = Math.max(Math.ceil((end - start) / TIME_TICK_COUNT), 1);
  const ticks: TickData[] = [];
  for (let index = Math.ceil(start / step) * step; index < end; index += step) {
    const time = at(options.studies.times, index);
    ticks.push({ value: index, position: scaleX(index), label: options.formatTime(time) });
  }
  return ticks;
}

function lastPrice(options: TradingGeometryOptions, scaleY: Scale, priceBottom: number) {
  const { closes } = options.studies;
  const value = closes.at(-1);
  if (value === undefined) return null;
  const previous = closes.at(-2) ?? value;
  return {
    value,
    y: clamp(scaleY(value), tradingMargin.top, priceBottom),
    rising: value >= previous,
    label: options.formatValue(value),
  };
}

function panes(
  options: TradingGeometryOptions,
  input: Omit<PaneInput, 'frame'>,
  rising: boolean[]
) {
  const shown = [options.studies.volume, options.studies.awesome, options.studies.rsi].map(Boolean);
  const { priceBottom, frames } = stackTradingPanes(shown.filter(Boolean).length, {
    height: options.height,
    paneHeight: options.paneHeight ?? DEFAULT_TRADING_PANE_HEIGHT,
  });
  let next = 0;
  const [volumeFrame, awesomeFrame, rsiFrame] = shown.map((isShown) =>
    isShown ? (frames[next++] ?? null) : null
  );
  return {
    priceBottom,
    volume: volumeFrame ? volumePane({ ...input, frame: volumeFrame }, rising) : null,
    awesome: awesomeFrame ? awesomePane({ ...input, frame: awesomeFrame }) : null,
    rsi: rsiFrame ? rsiPane({ ...input, frame: rsiFrame }) : null,
  };
}

export function createTradingGeometry(options: TradingGeometryOptions) {
  const { window, width } = options;
  if (window.end - window.start < 2) return null;
  const indices = Array.from({ length: window.end - window.start }, (_, k) => window.start + k);
  const scaleX = indexScale(window, width);
  const slotWidth = (width - tradingMargin.left - tradingMargin.right) / indices.length;
  const visible = slice(options.studies.candles, window).map((candle, k) => ({
    ...candle,
    time: at(indices, k),
  }));
  const rising = visible.map((candle) => candle.close >= candle.open);
  const layout = panes(options, { options, indices, scaleX }, rising);
  const { domain, scaleY } = priceScale(options, layout.priceBottom);
  return {
    ...layout,
    window,
    scaleX,
    scaleY,
    priceDomain: domain,
    slotWidth,
    bodies: computeCandleGeometry(visible, {
      scaleX,
      scaleY,
      bodyWidth: Math.max(slotWidth * BODY_RATIO, 1),
    }),
    bands: bandLayers(options, indices, { scaleX, scaleY }),
    priceTicks: computeAxisTicks(domain, scaleY, PRICE_TICK_COUNT, options.formatValue).filter(
      (tick) => tick.value >= domain[0] && tick.value <= domain[1]
    ),
    timeTicks: timeTicks(options, scaleX),
    lastPrice: lastPrice(options, scaleY, layout.priceBottom),
  };
}

export type TradingGeometry = NonNullable<ReturnType<typeof createTradingGeometry>>;
