import { expect, it } from 'vitest';

import { truncateMiddle } from './truncate-middle.js';

const ADDRESS = '0x71c7656ec7ab88b098defb751b7401b5f6d8976f';

it.each([
  { value: ADDRESS, head: 6, tail: 4, expected: '0x71c7…976f' },
  { value: 'abcdefghijk', head: 5, tail: 5, expected: 'abcdefghijk' },
  { value: 'abcdefghijkl', head: 5, tail: 5, expected: 'abcde…hijkl' },
  { value: 'abcdefghij', head: 3, tail: 0, expected: 'abc…' },
  { value: 'abcdefghij', head: 0, tail: 3, expected: '…hij' },
  { value: 'abcdefghij', head: -2, tail: 2.9, expected: '…ij' },
  { value: 'abcdefghij', head: Number.NaN, tail: 2, expected: '…ij' },
  { value: '', head: 6, tail: 4, expected: '' },
])('truncates $value with head $head and tail $tail', ({ value, head, tail, expected }) => {
  expect(truncateMiddle(value, { head, tail })).toBe(expected);
});
