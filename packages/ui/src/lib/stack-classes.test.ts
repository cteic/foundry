import { expect, it } from 'vitest';

import { stackClasses } from './stack-classes.js';

it.each<Parameters<typeof stackClasses>[0] & { expected: string }>([
  {
    direction: 'vertical',
    gap: 'none',
    align: 'start',
    shouldWrap: false,
    className: undefined,
    expected: 'cteic-stack cteic-stack--vertical cteic-stack--gap-none cteic-stack--align-start',
  },
  {
    direction: 'horizontal',
    gap: 'xs',
    align: 'center',
    shouldWrap: true,
    className: undefined,
    expected:
      'cteic-stack cteic-stack--horizontal cteic-stack--gap-xs cteic-stack--align-center cteic-stack--wrap',
  },
  {
    direction: 'vertical',
    gap: 'sm',
    align: 'end',
    shouldWrap: false,
    className: undefined,
    expected: 'cteic-stack cteic-stack--vertical cteic-stack--gap-sm cteic-stack--align-end',
  },
  {
    direction: 'horizontal',
    gap: 'md',
    align: 'stretch',
    shouldWrap: false,
    className: '',
    expected: 'cteic-stack cteic-stack--horizontal cteic-stack--gap-md cteic-stack--align-stretch',
  },
  {
    direction: 'vertical',
    gap: 'lg',
    align: 'baseline',
    shouldWrap: true,
    className: undefined,
    expected:
      'cteic-stack cteic-stack--vertical cteic-stack--gap-lg cteic-stack--align-baseline cteic-stack--wrap',
  },
  {
    direction: 'horizontal',
    gap: 'xl',
    align: 'start',
    shouldWrap: true,
    className: 'custom',
    expected:
      'cteic-stack cteic-stack--horizontal cteic-stack--gap-xl cteic-stack--align-start cteic-stack--wrap custom',
  },
])(
  'selects classes for direction $direction, gap $gap, align $align, and wrapping $shouldWrap',
  ({ expected, ...options }) => {
    expect(stackClasses(options)).toBe(expected);
  }
);
