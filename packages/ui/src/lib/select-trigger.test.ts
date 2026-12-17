import { expect, it } from 'vitest';

import { triggerAccessibleName, triggerExpanded } from './select-trigger.js';

it('includes the current choice or placeholder after the full field label', () => {
  expect(triggerAccessibleName('Country', 'France')).toBe('Country, France');
  expect(triggerAccessibleName('Country (required)', 'Choose a country')).toBe(
    'Country (required), Choose a country'
  );
});

it('reports whether the inline list is open', () => {
  expect(triggerExpanded(false, false)).toBe(false);
  expect(triggerExpanded(false, true)).toBe(true);
});

it('omits the expanded state when the app provides a picker', () => {
  expect(triggerExpanded(true, false)).toBeUndefined();
  expect(triggerExpanded(true, true)).toBeUndefined();
});
