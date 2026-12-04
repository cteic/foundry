import { describe, expect, it } from 'vitest';

import { summarizeViolations, wcagTags } from './a11y.js';

describe('wcagTags', () => {
  it('covers WCAG 2.2 AA and best practice', () => {
    expect(wcagTags).toContain('wcag22aa');
    expect(wcagTags).toContain('best-practice');
  });
});

describe('summarizeViolations', () => {
  it('names each rule, its count and its first element', () => {
    const lines = summarizeViolations([
      {
        id: 'color-contrast',
        help: 'Elements must meet minimum color contrast ratio thresholds',
        nodes: [{ target: ['section#work', 'h2'] }, { target: ['footer p'] }],
      },
    ]);
    expect(lines).toEqual([
      'color-contrast: 2 element(s). Elements must meet minimum color contrast ratio thresholds. First: section#work h2',
    ]);
  });

  it('returns nothing when there are no violations', () => {
    expect(summarizeViolations([])).toEqual([]);
  });
});
