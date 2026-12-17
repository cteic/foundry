import { describe, expect, it } from 'vitest';

import { candleSurface } from './candle-surface.js';
import { computeCandleGeometry } from './candles.js';

const candles = [{ time: 0, open: 10, close: 12, high: 15, low: 8 }];
const geometry = computeCandleGeometry(candles, {
  scaleX: () => 5,
  scaleY: (value) => 100 - value * 5,
  bodyWidth: 4,
});

describe('candleSurface', () => {
  it('reads the floor where there is no candle', () => {
    const surface = candleSurface(geometry, 12, 99);
    expect(surface[0]).toBe(99);
    expect(surface[11]).toBe(99);
  });

  it('reads the body top across the body', () => {
    const surface = candleSurface(geometry, 12, 99);
    expect(surface[3]).toBe(40);
    expect(surface[6]).toBe(40);
  });

  it('reads the wick tip at the candle centre', () => {
    expect(candleSurface(geometry, 12, 99)[5]).toBe(25);
  });

  it('ignores candle columns outside the width', () => {
    expect(candleSurface(geometry, 4, 99)).toHaveLength(4);
  });
});
