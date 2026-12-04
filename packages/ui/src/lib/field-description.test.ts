import { expect, it } from 'vitest';

import { fieldDescription } from './field-description.js';

it.each<
  [
    string | undefined,
    string | undefined,
    { hasHint: boolean; hasError: boolean; withoutCaller?: string; withCaller: string },
  ]
>([
  [undefined, undefined, { hasHint: false, hasError: false, withCaller: 'external' }],
  [undefined, '', { hasHint: false, hasError: false, withCaller: 'external' }],
  [
    undefined,
    'Error',
    {
      hasHint: false,
      hasError: true,
      withoutCaller: 'email-error',
      withCaller: 'email-error external',
    },
  ],
  ['', undefined, { hasHint: false, hasError: false, withCaller: 'external' }],
  ['', '', { hasHint: false, hasError: false, withCaller: 'external' }],
  [
    '',
    'Error',
    {
      hasHint: false,
      hasError: true,
      withoutCaller: 'email-error',
      withCaller: 'email-error external',
    },
  ],
  [
    'Hint',
    undefined,
    {
      hasHint: true,
      hasError: false,
      withoutCaller: 'email-hint',
      withCaller: 'email-hint external',
    },
  ],
  [
    'Hint',
    '',
    {
      hasHint: true,
      hasError: false,
      withoutCaller: 'email-hint',
      withCaller: 'email-hint external',
    },
  ],
  [
    'Hint',
    'Error',
    {
      hasHint: true,
      hasError: true,
      withoutCaller: 'email-hint email-error',
      withCaller: 'email-hint email-error external',
    },
  ],
])(
  'describes a field with hint %s and error %s',
  (hint, error, { hasHint, hasError, withoutCaller, withCaller }) => {
    const messages = { hintId: 'email-hint', errorId: 'email-error', hasHint, hasError };
    expect(fieldDescription('email', { hint, error, describedByProp: undefined })).toEqual({
      ...messages,
      describedBy: withoutCaller,
    });
    expect(fieldDescription('email', { hint, error, describedByProp: 'external' })).toEqual({
      ...messages,
      describedBy: withCaller,
    });
  }
);
