import { expect, it } from 'vitest';

import { buttonClasses, type ButtonSize, type ButtonVariant } from './button-classes.js';

it.each<{ variant: ButtonVariant; size: ButtonSize; className?: string; expected: string }>([
  {
    variant: 'primary',
    size: 'md',
    expected: 'cteic-button cteic-button--primary cteic-button--md',
  },
  {
    variant: 'secondary',
    size: 'sm',
    expected: 'cteic-button cteic-button--secondary cteic-button--sm',
  },
  {
    variant: 'ghost',
    size: 'md',
    className: '',
    expected: 'cteic-button cteic-button--ghost cteic-button--md',
  },
  {
    variant: 'quiet',
    size: 'sm',
    expected: 'cteic-button cteic-button--quiet cteic-button--sm',
  },
  {
    variant: 'danger',
    size: 'sm',
    className: 'custom',
    expected: 'cteic-button cteic-button--danger cteic-button--sm custom',
  },
])(
  'selects classes for variant $variant and size $size',
  ({ variant, size, className, expected }) => {
    expect(buttonClasses(variant, size, className)).toBe(expected);
  }
);
