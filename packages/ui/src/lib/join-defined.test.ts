import { expect, it } from 'vitest';

import { joinDefined, type MaybeToken } from './join-defined.js';

interface JoinCase {
  tokens: MaybeToken[];
  expected: string | undefined;
}

it.each<JoinCase>([
  { tokens: ['a', 'b'], expected: 'a b' },
  { tokens: ['a', undefined, 'b'], expected: 'a b' },
  { tokens: ['a', false, null, '', 'b'], expected: 'a b' },
  { tokens: [undefined, false, ''], expected: undefined },
  { tokens: [], expected: undefined },
])('joins $tokens to $expected', ({ tokens, expected }) => {
  expect(joinDefined(tokens)).toBe(expected);
});
