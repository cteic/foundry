import { expect, it } from 'vitest';

import { badgeClasses, type BadgeTone } from './badge-classes.js';

it.each<[BadgeTone, string | undefined, string]>([
  ['neutral', undefined, 'cteic-badge cteic-badge--neutral'],
  ['success', undefined, 'cteic-badge cteic-badge--success'],
  ['warning', undefined, 'cteic-badge cteic-badge--warning'],
  ['danger', '', 'cteic-badge cteic-badge--danger'],
  ['info', 'custom', 'cteic-badge cteic-badge--info custom'],
  ['accent', undefined, 'cteic-badge cteic-badge--accent'],
])('selects classes for tone %s with custom class %s', (tone, className, expected) => {
  expect(badgeClasses(tone, className)).toBe(expected);
});
