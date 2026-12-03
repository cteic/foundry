import { expect, it } from 'vitest';

import { describeMaskedSecret, maskSecret, SECRET_MASK } from './mask-secret.js';

it.each([
  { value: 'sk_live_51HxYz3f9a', visibleTail: 4, tail: '3f9a' },
  { value: 'sk_live_51HxYz3f9a', visibleTail: 0, tail: '' },
  { value: 'sk_live_51HxYz3f9a', visibleTail: 2.7, tail: '9a' },
  { value: 'sk_live_51HxYz3f9a', visibleTail: -1, tail: '' },
  { value: 'sk_live_51HxYz3f9a', visibleTail: Number.NaN, tail: '' },
  { value: 'abcdefgh', visibleTail: 4, tail: 'efgh' },
  { value: 'abcdefg', visibleTail: 4, tail: '' },
  { value: '', visibleTail: 4, tail: '' },
])('masks $value keeping a tail of $visibleTail as "$tail"', ({ value, visibleTail, tail }) => {
  expect(maskSecret(value, visibleTail)).toEqual({ mask: SECRET_MASK, tail });
});

it('keeps the mask the same length whatever the secret length', () => {
  expect(maskSecret('ab', 0).mask).toBe(maskSecret('a'.repeat(200), 0).mask);
});

it('describes the masked value for a screen reader', () => {
  expect(describeMaskedSecret('Hidden', '')).toBe('Hidden');
  expect(describeMaskedSecret('Hidden', '3f9a')).toBe('Hidden, ends with 3f9a');
});
