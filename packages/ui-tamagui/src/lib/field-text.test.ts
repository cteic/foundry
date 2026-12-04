import { describe, expect, it } from 'vitest';

import {
  accessibleLabel,
  fieldDescribedBy,
  fieldMessageIds,
  isPresent,
  joinIds,
  requiredSuffix,
} from './field-text.js';

describe('isPresent', () => {
  it.each([
    [undefined, false],
    ['', false],
    [' ', true],
    ['Hint', true],
  ])('treats %j as present: %s', (text, expected) => {
    expect(isPresent(text)).toBe(expected);
  });
});

describe('joinIds', () => {
  it('joins the ids that are set, in order', () => {
    expect(joinIds(['a', false, undefined, '', 'b'])).toBe('a b');
  });

  it('returns undefined when no id is set', () => {
    expect(joinIds([false, undefined, ''])).toBeUndefined();
    expect(joinIds([])).toBeUndefined();
  });
});

it('derives the hint and error ids from the control id', () => {
  expect(fieldMessageIds('email')).toEqual({ hintId: 'email-hint', errorId: 'email-error' });
});

it('wraps the required word in brackets after a space', () => {
  expect(requiredSuffix('riachtanach')).toBe(' (riachtanach)');
});

describe('accessibleLabel', () => {
  it('keeps the bare label when the field is optional', () => {
    expect(accessibleLabel('Email', false, 'required')).toBe('Email');
  });

  it('adds the required word when the field is required', () => {
    expect(accessibleLabel('Email', true, 'required')).toBe('Email (required)');
    expect(accessibleLabel('Email', true, 'riachtanach')).toBe('Email (riachtanach)');
  });
});

describe('fieldDescribedBy', () => {
  const ids = { hintId: 'email-hint', errorId: 'email-error' };

  interface Row {
    hint: string | undefined;
    error: string | undefined;
    describedBy: string | undefined;
    expected: string | undefined;
  }

  it.each<Row>([
    { hint: undefined, error: undefined, describedBy: undefined, expected: undefined },
    { hint: '', error: '', describedBy: undefined, expected: undefined },
    { hint: 'Hint', error: undefined, describedBy: undefined, expected: 'email-hint' },
    { hint: undefined, error: 'Error', describedBy: undefined, expected: 'email-error' },
    { hint: 'Hint', error: 'Error', describedBy: undefined, expected: 'email-hint email-error' },
    {
      hint: 'Hint',
      error: 'Error',
      describedBy: 'external',
      expected: 'email-hint email-error external',
    },
    { hint: undefined, error: undefined, describedBy: 'external', expected: 'external' },
  ])('hint $hint, error $error, caller $describedBy gives $expected', ({ expected, ...parts }) => {
    expect(fieldDescribedBy({ ...ids, ...parts })).toBe(expected);
  });
});
