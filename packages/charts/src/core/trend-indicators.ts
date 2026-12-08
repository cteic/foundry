import { at } from '../utils/at.js';
import { sma } from './indicators.js';
import type { DmiResult, IndicatorSeries } from './types.js';

/** The part of an OHLC bar the oscillators read. */
export interface HighLow {
  high: number;
  low: number;
}

export interface HighLowClose extends HighLow {
  close: number;
}

function assertPeriod(period: number): void {
  if (!Number.isInteger(period) || period < 1) {
    throw new RangeError(`period must be a positive integer, got ${String(period)}`);
  }
}

/** Median price of each bar: the midpoint of its high and low. */
export function medianPrice(bars: readonly HighLow[]): number[] {
  return bars.map((bar) => (bar.high + bar.low) / 2);
}

function subtract(left: IndicatorSeries, right: IndicatorSeries): IndicatorSeries {
  return left.map((value, i) => {
    const other = right[i] ?? null;
    return value === null || other === null ? null : value - other;
  });
}

/** Run `sma` over the defined tail of a series, keeping the warm-up `null`s. */
function smaOfSeries(series: IndicatorSeries, period: number): IndicatorSeries {
  const firstIndex = series.findIndex((value) => value !== null);
  if (firstIndex === -1) return series.map(() => null);
  const tail = sma(
    series.slice(firstIndex).map((value) => value ?? 0),
    period
  );
  return series.map((_, i) => (i < firstIndex ? null : (tail[i - firstIndex] ?? null)));
}

export interface AwesomeOptions {
  fastPeriod?: number;
  slowPeriod?: number;
}

/**
 * Awesome Oscillator: a fast SMA of the median price minus a slow one.
 * Defaults are Bill Williams' 5 and 34 periods. The first `slowPeriod - 1`
 * entries are `null`.
 */
export function awesomeOscillator(
  bars: readonly HighLow[],
  { fastPeriod = 5, slowPeriod = 34 }: AwesomeOptions = {}
): IndicatorSeries {
  const median = medianPrice(bars);
  return subtract(sma(median, fastPeriod), sma(median, slowPeriod));
}

export interface AcceleratorOptions extends AwesomeOptions {
  signalPeriod?: number;
}

/**
 * Accelerator Oscillator: the Awesome Oscillator minus its own SMA. It
 * measures whether momentum is speeding up or slowing down, so it turns
 * before price does. Defaults are 5, 34 and 5 periods. The first
 * `slowPeriod + signalPeriod - 2` entries are `null`.
 */
export function acceleratorOscillator(
  bars: readonly HighLow[],
  { fastPeriod = 5, slowPeriod = 34, signalPeriod = 5 }: AcceleratorOptions = {}
): IndicatorSeries {
  const awesome = awesomeOscillator(bars, { fastPeriod, slowPeriod });
  return subtract(awesome, smaOfSeries(awesome, signalPeriod));
}

interface Movement {
  trueRange: number;
  plus: number;
  minus: number;
}

function movement(bar: HighLowClose, previous: HighLowClose): Movement {
  const up = bar.high - previous.high;
  const down = previous.low - bar.low;
  return {
    trueRange: Math.max(
      bar.high - bar.low,
      Math.abs(bar.high - previous.close),
      Math.abs(bar.low - previous.close)
    ),
    plus: up > down && up > 0 ? up : 0,
    minus: down > up && down > 0 ? down : 0,
  };
}

function directionalIndex(plusDi: number, minusDi: number): number {
  const total = plusDi + minusDi;
  return total === 0 ? 0 : (100 * Math.abs(plusDi - minusDi)) / total;
}

/** `part` as a percentage of `whole`, or 0 when nothing has moved. */
function share(part: number, whole: number): number {
  return whole > 0 ? (100 * part) / whole : 0;
}

interface DirectionalLines {
  plusDi: IndicatorSeries;
  minusDi: IndicatorSeries;
}

/** Wilder-smoothed +DI and -DI. The sums seed by adding, then decay by one period's share. */
function directionalLines(bars: readonly HighLowClose[], period: number): DirectionalLines {
  const lines: DirectionalLines = { plusDi: [], minusDi: [] };
  const sums: Movement = { trueRange: 0, plus: 0, minus: 0 };

  for (let i = 0; i < bars.length; i++) {
    if (i > 0) {
      const step = movement(at(bars, i), at(bars, i - 1));
      const decay = i <= period ? 0 : 1 / period;
      sums.trueRange += step.trueRange - sums.trueRange * decay;
      sums.plus += step.plus - sums.plus * decay;
      sums.minus += step.minus - sums.minus * decay;
    }
    const isWarmingUp = i < period;
    lines.plusDi.push(isWarmingUp ? null : share(sums.plus, sums.trueRange));
    lines.minusDi.push(isWarmingUp ? null : share(sums.minus, sums.trueRange));
  }

  return lines;
}

/** Wilder average of the directional index, seeded with the mean of its first `period` values. */
function averageDirectionalIndex(
  { plusDi, minusDi }: DirectionalLines,
  period: number
): IndicatorSeries {
  const seedEnd = 2 * period - 1;
  let seed = 0;
  let average: number | null = null;

  return plusDi.map((plus, i) => {
    const minus = minusDi[i] ?? null;
    if (plus === null || minus === null) return null;
    const dx = directionalIndex(plus, minus);
    if (average !== null) average = (average * (period - 1) + dx) / period;
    else if (i === seedEnd) average = (seed + dx) / period;
    else seed += dx;
    return average;
  });
}

/**
 * Directional Movement Index with Wilder smoothing.
 *
 * - `plusDi` and `minusDi` (0 to 100) say which side is in control. They
 *   start at index `period`.
 * - `adx` (0 to 100) says how strong the trend is, whichever way it points.
 *   It starts at index `2 * period - 1`. Above 25 is read as a trend.
 */
export function dmi(bars: readonly HighLowClose[], period = 14): DmiResult {
  assertPeriod(period);
  const lines = directionalLines(bars, period);
  return { ...lines, adx: averageDirectionalIndex(lines, period) };
}
