import { describe, expect, it } from 'vitest';

import { minAmount, parseAmount, toSmallestUnit } from './amount.ts';

describe('parseAmount', () => {
  it.each([
    [21, 21n],
    ['1998', 1998n],
    ['0', 0n],
    [5n, 5n],
  ])('reads %s', (value, expected) => {
    expect(parseAmount(value)).toBe(expected);
  });

  it.each([[1.5], [-1], ['01'], ['1e3'], [' 7'], [2 ** 53], [-3n], [null]])(
    'refuses %s rather than rounding it',
    (value) => {
      expect(parseAmount(value)).toBeUndefined();
    }
  );
});

describe('toSmallestUnit', () => {
  it('converts exactly', () => {
    expect(toSmallestUnit(21, 1000n)).toBe(21_000n);
  });

  it('refuses a fraction', () => {
    expect(() => toSmallestUnit(0.5, 1000n)).toThrow(RangeError);
  });
});

describe('minAmount', () => {
  it('returns the tightest', () => {
    expect(minAmount(5n, 3n, 9n)).toBe(3n);
  });
});
