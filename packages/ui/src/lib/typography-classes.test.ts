import { expect, it } from 'vitest';

import {
  defaultHeadingSize,
  headingClasses,
  textClasses,
  type HeadingLevel,
  type HeadingSize,
} from './typography-classes.js';

it.each<[HeadingLevel, HeadingSize]>([
  [1, 'display'],
  [2, 'title'],
  [3, 'section'],
  [4, 'label'],
  [5, 'label'],
  [6, 'label'],
])('gives a level %i heading the %s size by default', (level, size) => {
  expect(defaultHeadingSize(level)).toBe(size);
});

it('selects heading classes for a size and a custom class', () => {
  expect(headingClasses('display')).toBe('cteic-heading cteic-heading--display');
  expect(headingClasses('label', 'custom')).toBe('cteic-heading cteic-heading--label custom');
});

it('selects text classes for a variant and a custom class', () => {
  expect(textClasses('body')).toBe('cteic-text cteic-text--body');
  expect(textClasses('mono', 'custom')).toBe('cteic-text cteic-text--mono custom');
});
