import { describe, expect, it } from 'vitest';

import {
  bollingerBands,
  ema,
  generateBandPath,
  macd,
  rsi,
  seriesToPoints,
  sma,
} from './indicators.js';

describe('sma', () => {
  it('averages each window and pads the warm-up with null', () => {
    expect(sma([1, 2, 3, 4, 5], 3)).toEqual([null, null, 2, 3, 4]);
  });

  it('rejects a period that is not a positive integer', () => {
    expect(() => sma([1, 2], 0)).toThrow(RangeError);
    expect(() => sma([1, 2], 1.5)).toThrow(RangeError);
  });
});

describe('ema', () => {
  it('seeds with the SMA and then weights recent values', () => {
    // alpha = 2 / 4 = 0.5; seed = (1 + 2 + 3) / 3 = 2
    expect(ema([1, 2, 3, 4, 5], 3)).toEqual([null, null, 2, 3, 4]);
    expect(ema([1, 2, 3, 10], 3)).toEqual([null, null, 2, 6]);
  });
});

describe('bollingerBands', () => {
  it('collapses onto the mean when prices are flat', () => {
    const bands = bollingerBands([5, 5, 5, 5], 2, 2);
    expect(bands.middle).toEqual([null, 5, 5, 5]);
    expect(bands.upper).toEqual([null, 5, 5, 5]);
    expect(bands.lower).toEqual([null, 5, 5, 5]);
  });

  it('sits multiplier population standard deviations from the mean', () => {
    // window [2, 4, 4, 4, 5, 5, 7, 9]: mean 5, population sd 2
    const bands = bollingerBands([2, 4, 4, 4, 5, 5, 7, 9], 8, 2);
    expect(bands.middle[7]).toBe(5);
    expect(bands.upper[7]).toBe(9);
    expect(bands.lower[7]).toBe(1);
  });

  it('defaults to 20 periods', () => {
    const values = Array.from({ length: 25 }, (_, i) => i);
    const bands = bollingerBands(values);
    expect(bands.middle[18]).toBeNull();
    expect(bands.middle[19]).toBe(9.5);
  });
});

describe('rsi', () => {
  it('reads 100 when every change is a gain', () => {
    const result = rsi([1, 2, 3, 4, 5], 3);
    expect(result).toEqual([null, null, null, 100, 100]);
  });

  it('reads 0 when every change is a loss and 50 when flat', () => {
    expect(rsi([5, 4, 3, 2], 2).at(-1)).toBe(0);
    expect(rsi([3, 3, 3, 3], 2).at(-1)).toBe(50);
  });

  it('matches a hand-worked Wilder value', () => {
    // changes: +1, -1, +2. First avg over 2: gain 0.5, loss 0.5 → 50.
    // Next: gain (0.5 + 2) / 2 = 1.25, loss (0.5 + 0) / 2 = 0.25 → 100 - 100 / 6
    const result = rsi([10, 11, 10, 12], 2);
    expect(result[2]).toBe(50);
    expect(result[3]).toBeCloseTo(100 - 100 / 6);
  });

  it('returns an empty series for no values', () => {
    expect(rsi([], 14)).toEqual([]);
  });
});

describe('macd', () => {
  it('is zero for flat prices once warmed up', () => {
    const result = macd(Array.from({ length: 40 }, () => 7));
    expect(result.macd[24]).toBeNull();
    expect(result.macd[25]).toBe(0);
    expect(result.signal[32]).toBeNull();
    expect(result.signal[33]).toBe(0);
    expect(result.histogram[33]).toBe(0);
  });

  it('turns positive in a steady uptrend', () => {
    const result = macd(Array.from({ length: 40 }, (_, i) => i));
    expect(result.macd.at(-1)).toBeGreaterThan(0);
  });

  it('returns all null when there is too little data', () => {
    const result = macd([1, 2, 3]);
    expect(result.macd).toEqual([null, null, null]);
    expect(result.signal).toEqual([null, null, null]);
  });
});

describe('seriesToPoints', () => {
  it('drops warm-up nulls and pairs values with x', () => {
    expect(seriesToPoints([10, 20, 30], [null, 1, 2])).toEqual([
      { x: 20, y: 1 },
      { x: 30, y: 2 },
    ]);
  });
});

describe('generateBandPath', () => {
  const identity = (v: number) => v;

  it('traces the upper band forward and the lower band back', () => {
    expect(
      generateBandPath(
        [0, 1, 2],
        { upper: [null, 5, 6], lower: [null, 1, 2] },
        { scaleX: identity, scaleY: identity }
      )
    ).toBe('M1,5L2,6L2,2L1,1Z');
  });

  it('returns an empty path with fewer than two defined points', () => {
    expect(
      generateBandPath([0], { upper: [1], lower: [0] }, { scaleX: identity, scaleY: identity })
    ).toBe('');
  });
});
