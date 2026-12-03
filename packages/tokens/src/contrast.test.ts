import { describe, expect, it } from 'vitest';

import { contrastRatio, firstReadable, parseHex } from './contrast.ts';

describe('parseHex', () => {
  it('reads six digits', () => {
    expect(parseHex('#1a2B3c')).toEqual([26, 43, 60]);
  });

  it('reads three digits by doubling each one', () => {
    expect(parseHex('#fa0')).toEqual([255, 170, 0]);
  });

  it.each(['red', '#12', 'rgb(0,0,0)', '#12345g'])('rejects %s', (value) => {
    expect(() => parseHex(value)).toThrow('Expected a hex colour');
  });
});

describe('contrastRatio', () => {
  it('gives 21 for black on white, in either order', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 5);
  });

  it('gives 1 for a colour on itself', () => {
    expect(contrastRatio('#3e63dd', '#3e63dd')).toBe(1);
  });

  it('matches the published WCAG value for mid grey on white', () => {
    expect(contrastRatio('#767676', '#ffffff')).toBeCloseTo(4.54, 2);
  });
});

describe('firstReadable', () => {
  it('returns the first candidate that passes on every background', () => {
    expect(firstReadable(['#999999', '#555555', '#000000'], ['#ffffff', '#eeeeee'], 4.5)).toBe(
      '#555555'
    );
  });

  it('returns the strongest candidate when none passes', () => {
    expect(firstReadable(['#cccccc', '#aaaaaa'], ['#ffffff'], 4.5)).toBe('#aaaaaa');
  });
});
