import { describe, expect, it } from 'vitest';

import {
  computeDomain,
  computeLogDomain,
  createLinearScale,
  createLogScale,
  logTicks,
  niceNumber,
  niceTicks,
} from './scales.js';

describe('createLinearScale', () => {
  it('maps domain to range linearly', () => {
    const scale = createLinearScale({ domain: [0, 100], range: [0, 200] });
    expect(scale(0)).toBe(0);
    expect(scale(50)).toBe(100);
    expect(scale(100)).toBe(200);
  });

  it('handles inverted range (for Y axis)', () => {
    const scale = createLinearScale({ domain: [0, 100], range: [200, 0] });
    expect(scale(0)).toBe(200);
    expect(scale(100)).toBe(0);
    expect(scale(50)).toBe(100);
  });

  it('handles zero-span domain', () => {
    const scale = createLinearScale({ domain: [5, 5], range: [0, 100] });
    expect(scale(5)).toBe(0);
  });
});

describe('computeDomain', () => {
  it('returns min/max of values', () => {
    expect(computeDomain([3, 1, 4, 1, 5])).toEqual([1, 5]);
  });

  it('applies padding', () => {
    const [min, max] = computeDomain([0, 100], 0.1);
    expect(min).toBe(-10);
    expect(max).toBe(110);
  });

  it('returns [0, 1] for empty array', () => {
    expect(computeDomain([])).toEqual([0, 1]);
  });
});

describe('niceTicks', () => {
  it('generates tick values', () => {
    const ticks = niceTicks(0, 100, 5);
    expect(ticks.length).toBeGreaterThan(0);
    expect(ticks[0]).toBeLessThanOrEqual(0);
    expect(ticks[ticks.length - 1]).toBeGreaterThanOrEqual(100);
  });

  it('handles small ranges', () => {
    const ticks = niceTicks(0.1, 0.5, 5);
    expect(ticks.length).toBeGreaterThan(0);
  });
});

describe('niceNumber', () => {
  it('rounds to nice values', () => {
    expect(niceNumber(11, true)).toBe(10);
    expect(niceNumber(35, true)).toBe(50);
    expect(niceNumber(75, true)).toBe(100);
  });
});

describe('createLogScale', () => {
  it('spaces each power of ten evenly', () => {
    const scale = createLogScale({ domain: [1, 1000], range: [0, 300] });
    expect(scale(1)).toBe(0);
    expect(scale(10)).toBeCloseTo(100);
    expect(scale(100)).toBeCloseTo(200);
    expect(scale(1000)).toBeCloseTo(300);
  });

  it('maps a value with no logarithm to the start of the range', () => {
    const scale = createLogScale({ domain: [1, 100], range: [200, 0] });
    expect(scale(0)).toBe(200);
    expect(scale(-5)).toBe(200);
  });

  it('rejects a domain that touches zero', () => {
    expect(() => createLogScale({ domain: [0, 10], range: [0, 1] })).toThrow(RangeError);
  });

  it('returns the start of the range for a single-value domain', () => {
    expect(createLogScale({ domain: [5, 5], range: [10, 90] })(5)).toBe(10);
  });
});

describe('computeLogDomain', () => {
  it('ignores values at or below zero', () => {
    expect(computeLogDomain([0, -3, 10, 1000])).toEqual([10, 1000]);
  });

  it('pads by a share of the span in log space', () => {
    const [low, high] = computeLogDomain([10, 1000], 0.5);
    expect(low).toBeCloseTo(1);
    expect(high).toBeCloseTo(10_000);
  });

  it('handles more values than a function can take as arguments', () => {
    const values = Array.from({ length: 600_000 }, (_, i) => i + 1);
    const [low, high] = computeLogDomain(values);
    expect(low).toBeCloseTo(1);
    expect(high).toBeCloseTo(600_000, 6);
    expect(computeDomain(values)).toEqual([1, 600_000]);
  });

  it('falls back to one decade when nothing is above zero', () => {
    expect(computeLogDomain([0, -1])).toEqual([1, 10]);
  });
});

describe('logTicks', () => {
  it('returns each power of ten inside the domain', () => {
    expect(logTicks(0.05, 120_000)).toEqual([0.1, 1, 10, 100, 1000, 10_000, 100_000]);
  });

  it('adds the 2 and 5 multiples when the domain holds fewer than two powers', () => {
    expect(logTicks(15, 80)).toEqual([20, 50]);
  });

  it('returns nothing for a domain that touches zero', () => {
    expect(logTicks(0, 100)).toEqual([]);
  });

  it('returns nothing for an infinite bound instead of looping', () => {
    expect(logTicks(1e300, Infinity)).toEqual([]);
    expect(logTicks(...computeLogDomain([1e300, 1e308], 0.5))).toEqual([]);
  });
});
