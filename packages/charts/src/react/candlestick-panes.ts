import { seriesToPoints } from '../core/indicators.js';
import { generateLinePath } from '../core/line.js';
import { createLinearScale } from '../core/scales.js';
import type { DmiResult, IndicatorSeries } from '../core/types.js';
import { at } from '../utils/at.js';

export const margin = { top: 16, right: 16, bottom: 28, left: 64 };
export const PANE_GAP = 12;

const DMI_MIN_CEILING = 50;
const DMI_CEILING_STEP = 10;
/** ADX above this level is read as a trending market. */
export const ADX_TREND_LEVEL = 25;

/** The vertical span of one indicator pane, in px. */
export interface PaneFrame {
  top: number;
  bottom: number;
}

function plotHeight(height: number): number {
  return Math.max(height - margin.top - margin.bottom, 0);
}

/**
 * The gap above each of `count` panes. Gaps shrink on a short chart, so
 * together they never take more than a quarter of the plot and the price
 * pane can never turn upside down.
 */
export function fitPaneGap(count: number, height: number): number {
  if (count === 0) return 0;
  return Math.min(PANE_GAP, plotHeight(height) / (4 * count));
}

/**
 * Shrink the requested pane heights to fit. After the gaps, the price pane
 * keeps at least half of what is left and the panes share the rest.
 */
export function fitPaneHeights(requested: readonly number[], height: number): number[] {
  const gaps = requested.length * fitPaneGap(requested.length, height);
  const budget = Math.max((plotHeight(height) - gaps) / 2, 0);
  const wanted = requested.map((value) => Math.max(value, 0));
  const total = wanted.reduce((sum, value) => sum + value, 0);
  if (total <= budget) return wanted;
  return wanted.map((value) => (value * budget) / total);
}

/**
 * Stack panes under the price pane, first pane on top. Returns the bottom
 * of the price pane and one frame per pane.
 */
export function stackPanes(heights: readonly number[], height: number) {
  const gap = fitPaneGap(heights.length, height);
  const fitted = fitPaneHeights(heights, height);
  const taken = fitted.reduce((sum, value) => sum + value + gap, 0);
  const priceBottom = height - margin.bottom - taken;

  let cursor = priceBottom;
  const frames: PaneFrame[] = fitted.map((paneHeight) => {
    const top = cursor + gap;
    cursor = top + paneHeight;
    return { top, bottom: cursor };
  });

  return { priceBottom, frames };
}

interface PaneContext {
  times: readonly number[];
  scaleX: (value: number) => number;
  frame: PaneFrame;
  /** The value just before the first one drawn, so the first bar's colour is right. */
  previousValue?: number | null;
}

export interface OscillatorBar {
  time: number;
  x: number;
  y: number;
  height: number;
  /** `true` when the value is at or above the previous bar's value. */
  rising: boolean;
}

function oscillatorBars(
  series: IndicatorSeries,
  { times, scaleX, previousValue }: PaneContext,
  scale: (value: number) => number
): OscillatorBar[] {
  const zeroY = scale(0);
  const bars: OscillatorBar[] = [];
  let previous = previousValue ?? 0;

  for (let i = 0; i < series.length && i < times.length; i++) {
    const value = series[i] ?? null;
    if (value === null) continue;
    const y = scale(value);
    const time = at(times, i);
    bars.push({
      time,
      x: scaleX(time),
      y: Math.min(y, zeroY),
      height: Math.max(Math.abs(y - zeroY), 1),
      rising: value >= previous,
    });
    previous = value;
  }

  return bars;
}

/** A histogram pane centred on zero, such as the Accelerator Oscillator. */
export function createOscillatorPane(series: IndicatorSeries, context: PaneContext) {
  const { frame } = context;
  const reach = series.reduce<number>((max, value) => Math.max(max, Math.abs(value ?? 0)), 0);
  const domain: [number, number] = reach === 0 ? [-1, 1] : [-reach, reach];
  const scale = createLinearScale({ domain, range: [frame.bottom, frame.top] });

  return {
    ...frame,
    series,
    domain,
    scale,
    zeroY: scale(0),
    bars: oscillatorBars(series, context, scale),
  };
}

function highest(series: IndicatorSeries): number {
  return series.reduce<number>((max, value) => Math.max(max, value ?? 0), 0);
}

/** A 0-based pane with the +DI, -DI and ADX lines. */
export function createDmiPane(result: DmiResult, { times, scaleX, frame }: PaneContext) {
  const peak = Math.max(highest(result.plusDi), highest(result.minusDi), highest(result.adx));
  const ceiling = Math.max(DMI_MIN_CEILING, Math.ceil(peak / DMI_CEILING_STEP) * DMI_CEILING_STEP);
  const domain: [number, number] = [0, ceiling];
  const scale = createLinearScale({ domain, range: [frame.bottom, frame.top] });
  const line = (series: IndicatorSeries) =>
    generateLinePath(seriesToPoints(times, series), scaleX, scale, 'linear');

  return {
    ...frame,
    result,
    domain,
    scale,
    trendY: scale(ADX_TREND_LEVEL),
    plusDiPath: line(result.plusDi),
    minusDiPath: line(result.minusDi),
    adxPath: line(result.adx),
  };
}

export type OscillatorPaneGeometry = ReturnType<typeof createOscillatorPane>;
export type DmiPaneGeometry = ReturnType<typeof createDmiPane>;
