import { describe, expect, it } from 'vitest';

import { combinations, variantName } from './variants.ts';

describe('combinations', () => {
  it('crosses every value of every property', () => {
    const combos = combinations({ variant: ['primary', 'ghost'], size: ['sm', 'md'] });
    expect(combos.map(variantName)).toEqual([
      'variant=primary, size=sm',
      'variant=primary, size=md',
      'variant=ghost, size=sm',
      'variant=ghost, size=md',
    ]);
  });

  it('gives one empty combination when there are no variants', () => {
    expect(combinations({})).toEqual([{}]);
  });
});
