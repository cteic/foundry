import { at } from '../utils/at.js';
import type { Candle } from './types.js';

/**
 * Convert standard candles to Heikin Ashi candles.
 *
 * Each Heikin Ashi candle averages the current and previous period, which
 * smooths noise and makes a trend easier to read:
 * - close = (open + high + low + close) / 4
 * - open = (previous HA open + previous HA close) / 2, seeded with (open + close) / 2
 * - high = max(high, HA open, HA close)
 * - low = min(low, HA open, HA close)
 */
export function toHeikinAshi(candles: readonly Candle[]): Candle[] {
  const result: Candle[] = [];

  for (let i = 0; i < candles.length; i++) {
    const candle = at(candles, i);
    const close = (candle.open + candle.high + candle.low + candle.close) / 4;
    const previous = result[i - 1];
    const open =
      previous === undefined
        ? (candle.open + candle.close) / 2
        : (previous.open + previous.close) / 2;

    result.push({
      ...candle,
      open,
      close,
      high: Math.max(candle.high, open, close),
      low: Math.min(candle.low, open, close),
    });
  }

  return result;
}

export interface CandleGeometry {
  candle: Candle;
  /** Centre of the candle on the x axis. */
  x: number;
  bodyX: number;
  bodyY: number;
  bodyWidth: number;
  bodyHeight: number;
  wickTop: number;
  wickBottom: number;
  /** `true` when close is at or above open. */
  rising: boolean;
}

/**
 * Pixel geometry for each candle: a body rectangle and a wick line.
 *
 * The body is at least 1px tall, so a doji (open equal to close) still shows.
 */
export interface CandleScales {
  scaleX: (v: number) => number;
  scaleY: (v: number) => number;
  bodyWidth: number;
}

export function computeCandleGeometry(
  candles: readonly Candle[],
  { scaleX, scaleY, bodyWidth }: CandleScales
): CandleGeometry[] {
  return candles.map((candle) => {
    const x = scaleX(candle.time);
    const openY = scaleY(candle.open);
    const closeY = scaleY(candle.close);
    const top = Math.min(openY, closeY);
    return {
      candle,
      x,
      bodyX: x - bodyWidth / 2,
      bodyY: top,
      bodyWidth,
      bodyHeight: Math.max(Math.abs(closeY - openY), 1),
      wickTop: scaleY(candle.high),
      wickBottom: scaleY(candle.low),
      rising: candle.close >= candle.open,
    };
  });
}

/**
 * Body width for `count` candles across `plotWidth` pixels, leaving a gap of
 * `gapRatio` of each slot between bodies. Never narrower than 1px.
 */
export function computeCandleWidth(count: number, plotWidth: number, gapRatio = 0.3): number {
  if (count <= 0) return 1;
  return Math.max((plotWidth / count) * (1 - gapRatio), 1);
}

/**
 * How many of `total` candles to draw: all of them unless `requested` asks for
 * fewer, and never fewer than two, which a chart needs to draw anything.
 */
export function visibleTailLength(total: number, requested?: number): number {
  if (requested === undefined) return total;
  return Math.min(Math.max(Math.floor(requested), 2), total);
}
