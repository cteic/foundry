import { describe, expect, it } from 'vitest';

import { pluralise, truncateMiddle } from './text.ts';

describe('truncateMiddle', () => {
  it('keeps the head and tail of an address', () => {
    expect(truncateMiddle('0x71c7656ec7ab88b098defb751b7401b5f6d8976f', { head: 6, tail: 4 })).toBe(
      '0x71c7…976f'
    );
  });

  it('leaves a value that is short enough alone', () => {
    expect(truncateMiddle('short', { head: 2, tail: 2 })).toBe('short');
    expect(truncateMiddle('abcde', { head: 2, tail: 2 })).toBe('abcde');
  });

  it('cuts a value one character too long', () => {
    expect(truncateMiddle('abcdef', { head: 2, tail: 2 })).toBe('ab…ef');
  });

  it('can keep the head only', () => {
    expect(truncateMiddle('abcdefg', { head: 3, tail: 0 })).toBe('abc…');
  });

  it('never splits an emoji', () => {
    expect(truncateMiddle('😀😁😂🤣😃😄😅😆', { head: 2, tail: 2 })).toBe('😀😁…😅😆');
  });

  it('takes a custom ellipsis', () => {
    expect(truncateMiddle('abcdefghij', { head: 2, tail: 2, ellipsis: '...' })).toBe('ab...ij');
  });
});

describe('pluralise', () => {
  const items = { one: '{count} item', other: '{count} items' };

  it.each([
    [0, '0 items'],
    [1, '1 item'],
    [2, '2 items'],
    [1.5, '1.5 items'],
    [1234, '1,234 items'],
  ])('picks the en-IE form for %s', (count, expected) => {
    expect(pluralise(count, items)).toBe(expected);
  });

  it('formats the count for the locale', () => {
    expect(pluralise(1234, items, 'de-DE')).toBe('1.234 items');
  });

  it('uses the Irish dual form', () => {
    const forms = { one: '{count} mhír', two: '{count} mhír (dhá)', other: '{count} míreanna' };
    expect(pluralise(2, forms, 'ga-IE')).toBe('2 mhír (dhá)');
    expect(pluralise(1, forms, 'ga-IE')).toBe('1 mhír');
  });

  it('falls back to other when a category has no form', () => {
    expect(pluralise(2, { one: 'one thing', other: 'many things' }, 'ga-IE')).toBe('many things');
  });

  it('works without a count placeholder', () => {
    expect(pluralise(1, { one: 'item', other: 'items' })).toBe('item');
  });
});
