import { createElement } from 'react';
import { expect, it } from 'vitest';

import { isTextContent } from './is-text-content.js';

it.each([
  ['a string', 'Sent', true],
  ['an empty string', '', true],
  ['a number', 120, true],
  ['zero', 0, true],
  ['a list of strings and numbers', ['Total: ', 120], true],
  ['an empty list', [], true],
  ['an element', createElement('span'), false],
  ['a list with an element', ['Total: ', createElement('span')], false],
  ['nothing', undefined, false],
  ['null', null, false],
  ['a boolean', true, false],
])('treats %s as text: %s', (_name, children, expected) => {
  expect(isTextContent(children)).toBe(expected);
});
