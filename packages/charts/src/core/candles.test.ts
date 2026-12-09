import { describe, expect, it } from 'vitest';

import {
  computeCandleGeometry,
  computeCandleWidth,
  toHeikinAshi,
  visibleTailLength,
} from './candles.js';
import type { Candle } from './types.js';

const candles: Candle[] = [
  { time: 0, open: 10, high: 14, low: 8, close: 12 },
  { time: 1, open: 12, high: 16, low: 11, close: 15 },
  { time: 2, open: 15, high: 15, low: 9, close: 10 },
];

describe('toHeikinAshi', () => {
  it('returns an empty list for no candles', () => {
    expect(toHeikinAshi([])).toEqual([]);
  });

  it('seeds the first open with the midpoint of open and close', () => {
    const [first] = toHeikinAshi(candles);
    expect(first).toEqual({ time: 0, open: 11, close: 11, high: 14, low: 8 });
  });

  it('averages the previous Heikin Ashi candle into each open', () => {
    const ha = toHeikinAshi(candles);
    // close = (12 + 16 + 11 + 15) / 4, open = (11 + 11) / 2
    expect(ha[1]).toEqual({ time: 1, open: 11, close: 13.5, high: 16, low: 11 });
    // close = (15 + 15 + 9 + 10) / 4, open = (11 + 13.5) / 2
    expect(ha[2]).toEqual({ time: 2, open: 12.25, close: 12.25, high: 15, low: 9 });
  });

  it('keeps high and low wrapping the body', () => {
    const gap: Candle[] = [
      { time: 0, open: 100, high: 101, low: 99, close: 100 },
      { time: 1, open: 50, high: 51, low: 49, close: 50 },
    ];
    const ha = toHeikinAshi(gap);
    for (const candle of ha) {
      expect(candle.high).toBeGreaterThanOrEqual(Math.max(candle.open, candle.close));
      expect(candle.low).toBeLessThanOrEqual(Math.min(candle.open, candle.close));
    }
  });

  it('carries volume through unchanged', () => {
    const [first] = toHeikinAshi([{ time: 0, open: 1, high: 2, low: 0, close: 1, volume: 42 }]);
    expect(first?.volume).toBe(42);
  });
});

describe('computeCandleGeometry', () => {
  const identity = (v: number) => v;
  const flipY = (v: number) => 100 - v;

  it('places the body between open and close and the wick between high and low', () => {
    const [geo] = computeCandleGeometry(candles, { scaleX: identity, scaleY: flipY, bodyWidth: 4 });
    expect(geo).toMatchObject({
      x: 0,
      bodyX: -2,
      bodyY: 88,
      bodyWidth: 4,
      bodyHeight: 2,
      wickTop: 86,
      wickBottom: 92,
      rising: true,
    });
  });

  it('marks a falling candle and keeps a doji at least 1px tall', () => {
    const geos = computeCandleGeometry(
      [...candles, { time: 3, open: 10, high: 11, low: 9, close: 10 }],
      { scaleX: identity, scaleY: flipY, bodyWidth: 4 }
    );
    expect(geos[2]?.rising).toBe(false);
    expect(geos[3]?.bodyHeight).toBe(1);
  });
});

describe('computeCandleWidth', () => {
  it('leaves a gap between bodies', () => {
    expect(computeCandleWidth(10, 100)).toBeCloseTo(7);
  });

  it('never goes below 1px', () => {
    expect(computeCandleWidth(1000, 100)).toBe(1);
    expect(computeCandleWidth(0, 100)).toBe(1);
  });
});

describe('visibleTailLength', () => {
  it('draws every candle unless asked for fewer', () => {
    expect(visibleTailLength(30)).toBe(30);
    expect(visibleTailLength(30, 10)).toBe(10);
  });

  it('never asks for more candles than exist, or fewer than two', () => {
    expect(visibleTailLength(30, 500)).toBe(30);
    expect(visibleTailLength(30, 0)).toBe(2);
    expect(visibleTailLength(30, 7.9)).toBe(7);
  });
});
