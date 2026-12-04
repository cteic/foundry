import { at } from '../utils/at.js';
import { lineTo, moveTo } from './paths.js';
import type { BollingerBands, DataPoint, IndicatorSeries, MacdResult } from './types.js';

function assertPeriod(period: number): void {
  if (!Number.isInteger(period) || period < 1) {
    throw new RangeError(`period must be a positive integer, got ${String(period)}`);
  }
}

/**
 * Simple moving average. The first `period - 1` entries are `null`.
 */
export function sma(values: readonly number[], period: number): IndicatorSeries {
  assertPeriod(period);
  const result: IndicatorSeries = [];
  let sum = 0;

  for (let i = 0; i < values.length; i++) {
    sum += at(values, i);
    if (i >= period) sum -= at(values, i - period);
    result.push(i >= period - 1 ? sum / period : null);
  }

  return result;
}

/**
 * Exponential moving average, seeded with the SMA of the first `period`
 * values. The first `period - 1` entries are `null`.
 */
export function ema(values: readonly number[], period: number): IndicatorSeries {
  assertPeriod(period);
  const result: IndicatorSeries = [];
  const alpha = 2 / (period + 1);
  let previous: number | null = null;
  let seedSum = 0;

  for (let i = 0; i < values.length; i++) {
    const value = at(values, i);
    if (previous === null) {
      seedSum += value;
      if (i === period - 1) previous = seedSum / period;
    } else {
      previous = value * alpha + previous * (1 - alpha);
    }
    result.push(previous);
  }

  return result;
}

/**
 * Bollinger Bands: an SMA middle band with upper and lower bands
 * `multiplier` population standard deviations away. Defaults are the
 * conventional 20 periods and 2 standard deviations.
 */
export function bollingerBands(
  values: readonly number[],
  period = 20,
  multiplier = 2
): BollingerBands {
  const middle = sma(values, period);
  const upper: IndicatorSeries = [];
  const lower: IndicatorSeries = [];

  for (let i = 0; i < values.length; i++) {
    const mean = middle[i] ?? null;
    if (mean === null) {
      upper.push(null);
      lower.push(null);
      continue;
    }
    let squares = 0;
    for (let j = i - period + 1; j <= i; j++) {
      squares += (at(values, j) - mean) ** 2;
    }
    const deviation = Math.sqrt(squares / period) * multiplier;
    upper.push(mean + deviation);
    lower.push(mean - deviation);
  }

  return { middle, upper, lower };
}

/**
 * Relative Strength Index with Wilder smoothing, from 0 to 100.
 * The first `period` entries are `null`. A flat window reads 50.
 */
export function rsi(values: readonly number[], period = 14): IndicatorSeries {
  assertPeriod(period);
  const result: IndicatorSeries = values.length > 0 ? [null] : [];
  let avgGain = 0;
  let avgLoss = 0;

  for (let i = 1; i < values.length; i++) {
    const change = at(values, i) - at(values, i - 1);
    const gain = Math.max(change, 0);
    const loss = Math.max(-change, 0);

    if (i <= period) {
      avgGain += gain / period;
      avgLoss += loss / period;
      if (i < period) {
        result.push(null);
        continue;
      }
    } else {
      avgGain = (avgGain * (period - 1) + gain) / period;
      avgLoss = (avgLoss * (period - 1) + loss) / period;
    }

    if (avgGain === 0 && avgLoss === 0) result.push(50);
    else if (avgLoss === 0) result.push(100);
    else result.push(100 - 100 / (1 + avgGain / avgLoss));
  }

  return result;
}

/**
 * MACD: fast EMA minus slow EMA, a signal EMA of that line, and their
 * difference as a histogram. Defaults are the conventional 12, 26 and 9.
 */
export interface MacdOptions {
  fastPeriod?: number;
  slowPeriod?: number;
  signalPeriod?: number;
}

export function macd(
  values: readonly number[],
  { fastPeriod = 12, slowPeriod = 26, signalPeriod = 9 }: MacdOptions = {}
): MacdResult {
  const fast = ema(values, fastPeriod);
  const slow = ema(values, slowPeriod);
  const line: IndicatorSeries = values.map((_, i) => {
    const f = fast[i] ?? null;
    const s = slow[i] ?? null;
    return f === null || s === null ? null : f - s;
  });

  const firstIndex = line.findIndex((value) => value !== null);
  const defined = firstIndex === -1 ? [] : line.slice(firstIndex).map((value) => value ?? 0);
  const signalTail = ema(defined, signalPeriod);
  const signal: IndicatorSeries = line.map((_, i) =>
    firstIndex === -1 || i < firstIndex ? null : (signalTail[i - firstIndex] ?? null)
  );
  const histogram: IndicatorSeries = line.map((value, i) => {
    const s = signal[i] ?? null;
    return value === null || s === null ? null : value - s;
  });

  return { macd: line, signal, histogram };
}

/**
 * Pair an indicator series with its x values, dropping warm-up `null`s, so
 * the result feeds straight into `generateLinePath`.
 */
export function seriesToPoints(xs: readonly number[], series: IndicatorSeries): DataPoint[] {
  const points: DataPoint[] = [];
  for (let i = 0; i < series.length && i < xs.length; i++) {
    const y = series[i] ?? null;
    if (y !== null) points.push({ x: at(xs, i), y });
  }
  return points;
}

/**
 * A closed path filling the area between an upper and a lower series, such
 * as the region between Bollinger Bands. Points where either is `null` are
 * skipped.
 */
export interface Band {
  upper: IndicatorSeries;
  lower: IndicatorSeries;
}

export interface XYScales {
  scaleX: (v: number) => number;
  scaleY: (v: number) => number;
}

export function generateBandPath(
  xs: readonly number[],
  { upper, lower }: Band,
  { scaleX, scaleY }: XYScales
): string {
  const top: [number, number][] = [];
  const bottom: [number, number][] = [];

  for (let i = 0; i < xs.length; i++) {
    const u = upper[i] ?? null;
    const l = lower[i] ?? null;
    if (u === null || l === null) continue;
    const x = scaleX(at(xs, i));
    top.push([x, scaleY(u)]);
    bottom.push([x, scaleY(l)]);
  }

  if (top.length < 2) return '';

  const [startX, startY] = at(top, 0);
  const parts = [moveTo(startX, startY)];
  for (let i = 1; i < top.length; i++) {
    const [x, y] = at(top, i);
    parts.push(lineTo(x, y));
  }
  for (let i = bottom.length - 1; i >= 0; i--) {
    const [x, y] = at(bottom, i);
    parts.push(lineTo(x, y));
  }
  parts.push('Z');
  return parts.join('');
}
