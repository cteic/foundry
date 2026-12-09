import { describe, expect, it } from 'vitest';

import {
  acceleratorOscillator,
  awesomeOscillator,
  dmi,
  medianPrice,
  type HighLowClose,
} from './trend-indicators.js';

function flatBars(medians: number[]) {
  return medians.map((value) => ({ high: value, low: value }));
}

describe('medianPrice', () => {
  it('takes the midpoint of the high and the low', () => {
    expect(
      medianPrice([
        { high: 12, low: 8 },
        { high: 5, low: 4 },
      ])
    ).toEqual([10, 4.5]);
  });
});

describe('awesomeOscillator', () => {
  it('subtracts the slow average of the median from the fast one', () => {
    // fast 1 and slow 2: each value is half the latest change in the median
    const result = awesomeOscillator(flatBars([1, 2, 4, 7]), { fastPeriod: 1, slowPeriod: 2 });
    expect(result).toEqual([null, 0.5, 1, 1.5]);
  });

  it('defaults to 5 and 34 periods', () => {
    const result = awesomeOscillator(flatBars(Array.from({ length: 40 }, (_, i) => i)));
    expect(result[32]).toBeNull();
    // SMA5 trails a straight line by 2 and SMA34 by 16.5
    expect(result[33]).toBeCloseTo(14.5);
  });
});

describe('acceleratorOscillator', () => {
  it('subtracts the signal average from the awesome oscillator', () => {
    const result = acceleratorOscillator(flatBars([1, 2, 4, 7]), {
      fastPeriod: 1,
      slowPeriod: 2,
      signalPeriod: 2,
    });
    expect(result).toEqual([null, null, 0.25, 0.25]);
  });

  it('reads zero while price moves at a steady speed', () => {
    const result = acceleratorOscillator(flatBars(Array.from({ length: 45 }, (_, i) => 100 + i)));
    expect(result[36]).toBeNull();
    expect(result[37]).toBeCloseTo(0);
    expect(result[44]).toBeCloseTo(0);
  });

  it('is positive while price speeds up and negative while it slows', () => {
    const speedingUp = flatBars(Array.from({ length: 45 }, (_, i) => i * i));
    const slowingDown = flatBars(Array.from({ length: 45 }, (_, i) => -(i * i)));
    expect(acceleratorOscillator(speedingUp)[44]).toBeGreaterThan(0);
    expect(acceleratorOscillator(slowingDown)[44]).toBeLessThan(0);
  });

  it('returns only nulls when there are too few bars', () => {
    expect(acceleratorOscillator(flatBars([1, 2, 3]))).toEqual([null, null, null]);
  });
});

describe('dmi', () => {
  const bars: HighLowClose[] = [
    { high: 10, low: 8, close: 9 },
    { high: 12, low: 9, close: 11 },
    { high: 13, low: 11, close: 12 },
    { high: 12, low: 9, close: 10 },
    { high: 11, low: 7, close: 8 },
  ];

  it('reports which side is in control from index `period`', () => {
    const { plusDi, minusDi } = dmi(bars, 2);
    // Two up moves of 2 and 1 over a true range of 3 + 2
    expect(plusDi.slice(0, 3)).toEqual([null, null, 60]);
    expect(minusDi.slice(0, 3)).toEqual([null, null, 0]);
    // Wilder decay: range 5.5, up 1.5, down 2
    expect(plusDi[3]).toBeCloseTo(27.2727, 4);
    expect(minusDi[3]).toBeCloseTo(36.3636, 4);
    expect(plusDi[4]).toBeCloseTo(11.1111, 4);
    expect(minusDi[4]).toBeCloseTo(44.4444, 4);
  });

  it('averages the directional index into ADX from index `2 * period - 1`', () => {
    const { adx } = dmi(bars, 2);
    expect(adx.slice(0, 3)).toEqual([null, null, null]);
    // DX is 100 then 14.2857, so the seed is their mean
    expect(adx[3]).toBeCloseTo(57.1429, 4);
    // Next DX is 60: (57.1429 + 60) / 2
    expect(adx[4]).toBeCloseTo(58.5714, 4);
  });

  it('reads zero on every line when price never moves', () => {
    const still = Array.from({ length: 6 }, () => ({ high: 5, low: 5, close: 5 }));
    const { plusDi, minusDi, adx } = dmi(still, 2);
    expect(plusDi.slice(2)).toEqual([0, 0, 0, 0]);
    expect(minusDi.slice(2)).toEqual([0, 0, 0, 0]);
    expect(adx.slice(3)).toEqual([0, 0, 0]);
  });

  it('returns one entry per bar and handles an empty list', () => {
    expect(dmi([], 14)).toEqual({ plusDi: [], minusDi: [], adx: [] });
    expect(dmi(bars).adx).toHaveLength(bars.length);
  });

  it('rejects a period that is not a positive integer', () => {
    expect(() => dmi(bars, 0)).toThrow(RangeError);
  });
});
