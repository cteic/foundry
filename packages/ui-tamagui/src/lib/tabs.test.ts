import { describe, expect, it } from 'vitest';

import { nextTabIndex } from './tabs.js';

describe('nextTabIndex', () => {
  it.each([
    { key: 'ArrowRight', current: 0, expected: 1 },
    { key: 'ArrowRight', current: 2, expected: 0 },
    { key: 'ArrowLeft', current: 0, expected: 2 },
    { key: 'Home', current: 2, expected: 0 },
    { key: 'End', current: 0, expected: 2 },
    { key: 'Enter', current: 0, expected: undefined },
  ])('moves $key from $current to $expected of three', ({ key, current, expected }) => {
    expect(nextTabIndex(key, current, 3)).toBe(expected);
  });

  it('ignores every key when there are no tabs', () => {
    expect(nextTabIndex('ArrowRight', -1, 0)).toBeUndefined();
  });
});
