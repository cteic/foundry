import type { JsonObject } from './json.ts';
import type { TextBlock, ToolResult } from './result.ts';
import { summary, type Summary } from './summary.ts';

export class ToolFailure<Code extends string> extends Error {
  readonly code: Code;
  readonly details: JsonObject;

  constructor(code: Code, message: Summary, details: JsonObject = {}) {
    super(message.text);
    this.name = 'ToolFailure';
    this.code = code;
    this.details = details;
  }
}

export interface Refusal<Code extends string> {
  reason: Code;
  message: string;
  details: JsonObject;
}

export interface CodeSet<Code extends string> {
  readonly codes: readonly Code[];
  is: (value: unknown) => value is Code;
  failure: (code: Code, message: Summary, details?: JsonObject) => ToolFailure<Code>;
  refusal: (code: Code, message: Summary, details?: JsonObject) => Refusal<Code>;
}

const CODE_PATTERN = /^[a-z][a-z0-9]*(_[a-z0-9]+)*$/;

export function defineCodes<const Codes extends readonly string[]>(
  codes: Codes
): CodeSet<Codes[number]> {
  const known = new Set<string>(codes);
  if (known.size !== codes.length) throw new Error('codes must be unique');
  const bad = codes.filter((code) => !CODE_PATTERN.test(code));
  if (bad.length > 0) throw new Error(`codes must be snake_case: ${bad.join(', ')}`);
  const is = (value: unknown): value is Codes[number] =>
    typeof value === 'string' && known.has(value);
  const declared = (code: string): void => {
    if (!known.has(code)) throw new Error(`code is not declared: ${code}`);
  };
  return {
    codes: Object.freeze([...codes]),
    is,
    failure: (code, message, details = {}) => {
      declared(code);
      return new ToolFailure(code, message, details);
    },
    refusal: (code, message, details = {}) => {
      declared(code);
      return { reason: code, message: message.text, details };
    },
  };
}

export function toolError<Code extends string>(failure: ToolFailure<Code>): ToolResult<never> {
  const json: TextBlock = {
    type: 'text',
    text: JSON.stringify({
      error: { code: failure.code, message: failure.message, details: failure.details },
    }),
  };
  return { content: [{ type: 'text', text: failure.message }, json], isError: true };
}

export interface FallbackCodes<Code extends string> {
  internal: Code;
  timeout?: Code;
}

export function toToolFailure<Code extends string>(
  error: unknown,
  codes: CodeSet<Code>,
  fallback: FallbackCodes<NoInfer<Code>>
): ToolFailure<Code> {
  for (const code of [fallback.internal, fallback.timeout]) {
    if (code !== undefined && !codes.codes.includes(code)) {
      throw new Error(`fallback code is not declared: ${code}`);
    }
  }
  if (isFailureOf(error, codes)) return error;
  const isTimeout =
    error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError');
  if (isTimeout && fallback.timeout !== undefined) {
    return new ToolFailure(fallback.timeout, summary`The operation timed out.`);
  }
  return new ToolFailure(fallback.internal, summary`Unexpected internal error.`);
}

function isFailureOf<Code extends string>(
  error: unknown,
  codes: CodeSet<Code>
): error is ToolFailure<Code> {
  return error instanceof ToolFailure && codes.is(error.code);
}
