import { describe, expect, it } from 'vitest';

import { createRandom } from './random.ts';

function take(next: () => number, count: number): number[] {
  return Array.from({ length: count }, () => next());
}

describe('createRandom', () => {
  it('repeats the same sequence for the same seed', () => {
    expect(take(createRandom(42), 5)).toEqual(take(createRandom(42), 5));
  });

  it('gives a different sequence for a different seed', () => {
    expect(take(createRandom(42), 5)).not.toEqual(take(createRandom(43), 5));
  });

  it('stays from 0 up to, but not including, 1', () => {
    const values = take(createRandom(7), 10_000);
    expect(Math.min(...values)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...values)).toBeLessThan(1);
  });
});
