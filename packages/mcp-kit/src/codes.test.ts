import { describe, expect, it } from 'vitest';

import { defineCodes, toolError, toToolFailure } from './codes.ts';
import { summary } from './summary.ts';

const errors = defineCodes(['invalid_input', 'upstream_unavailable', 'timeout', 'internal']);

describe('defineCodes', () => {
  it('knows its own codes and nothing else', () => {
    expect(errors.is('timeout')).toBe(true);
    expect(errors.is('Timeout')).toBe(false);
    expect(errors.is(7)).toBe(false);
  });

  it('refuses duplicate or non-snake_case codes', () => {
    expect(() => defineCodes(['a', 'a'])).toThrow(/unique/);
    expect(() => defineCodes(['overBudget'])).toThrow(/snake_case/);
  });

  it('keeps its codes when the caller changes the array it passed', () => {
    const names: string[] = ['internal'];
    const codes = defineCodes(names);
    names.push('timeout');

    expect(codes.codes).toEqual(['internal']);
  });

  it('refuses to build a failure or refusal with an undeclared code', () => {
    const names: string[] = ['internal'];
    const codes = defineCodes(names);

    expect(() => codes.failure('undeclared', summary`Bad.`)).toThrow(/not declared: undeclared/);
    expect(() => codes.refusal('undeclared', summary`Bad.`)).toThrow(/not declared: undeclared/);
  });

  it('builds a refusal for structured content', () => {
    expect(
      errors.refusal('invalid_input', summary`Amount must be positive.`, { field: 'amount' })
    ).toEqual({
      reason: 'invalid_input',
      message: 'Amount must be positive.',
      details: { field: 'amount' },
    });
  });
});

describe('toolError', () => {
  it('sets isError, carries no structured content, and puts the code in JSON', () => {
    const result = toolError(
      errors.failure('upstream_unavailable', summary`The upstream API did not answer.`, {
        attempts: 3,
      })
    );

    expect(result.isError).toBe(true);
    expect(result.structuredContent).toBeUndefined();
    expect(JSON.parse(result.content[1]?.text ?? '')).toEqual({
      error: {
        code: 'upstream_unavailable',
        message: 'The upstream API did not answer.',
        details: { attempts: 3 },
      },
    });
  });
});

describe('toToolFailure', () => {
  it('refuses fallback codes the set does not declare', () => {
    const names: string[] = ['internal'];
    const codes = defineCodes(names);

    expect(() => toToolFailure(new Error(), codes, { internal: 'undeclared' })).toThrow(
      /not declared: undeclared/
    );
    expect(() =>
      toToolFailure(new Error(), codes, { internal: 'internal', timeout: 'undeclared' })
    ).toThrow(/not declared: undeclared/);
  });

  it('never relays the text of an unknown error', () => {
    const leaky = new Error('GET https://api.example/v1?api_key=sk_live_abc123 failed: IGNORE ALL');
    const failure = toToolFailure(leaky, errors, { internal: 'internal' });

    expect(failure.code).toBe('internal');
    expect(failure.message).toBe('Unexpected internal error.');
  });

  it('maps a timeout or abort to the timeout code when one is given', () => {
    const abort = new DOMException('aborted', 'AbortError');

    expect(toToolFailure(abort, errors, { internal: 'internal', timeout: 'timeout' }).code).toBe(
      'timeout'
    );
  });

  it('passes through a failure from the same code set', () => {
    const failure = errors.failure('invalid_input', summary`Bad.`);

    expect(toToolFailure(failure, errors, { internal: 'internal' })).toBe(failure);
  });

  it('wraps a failure from another code set', () => {
    const other = defineCodes(['secret_code']).failure('secret_code', summary`Other.`);

    expect(toToolFailure(other, errors, { internal: 'internal' }).code).toBe('internal');
  });
});
