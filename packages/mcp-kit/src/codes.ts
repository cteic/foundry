import type { JsonObject } from './json.ts';
import type { TextBlock, ToolResult } from './result.ts';
import { summary, type Summary } from './summary.ts';

/** A failure with a stable code, a server-written message and machine-readable details. */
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

/** A refusal is a normal result, not an error: the call was valid and a rule said no. */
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

/**
 * Declares a closed set of stable codes. Codes are snake_case and never change meaning once
 * shipped: a client may branch on them. Add a code; never rename or reuse one.
 *
 * ```ts
 * const errors = defineCodes(['invalid_input', 'upstream_unavailable', 'internal']);
 * ```
 */
export function defineCodes<const Codes extends readonly string[]>(
  codes: Codes
): CodeSet<Codes[number]> {
  const known = new Set<string>(codes);
  if (known.size !== codes.length) throw new Error('codes must be unique');
  const bad = codes.filter((code) => !CODE_PATTERN.test(code));
  if (bad.length > 0) throw new Error(`codes must be snake_case: ${bad.join(', ')}`);
  const is = (value: unknown): value is Codes[number] =>
    typeof value === 'string' && known.has(value);
  return {
    codes,
    is,
    failure: (code, message, details = {}) => new ToolFailure(code, message, details),
    refusal: (code, message, details = {}) => ({ reason: code, message: message.text, details }),
  };
}

/**
 * An MCP tool error result (`isError: true`). It carries no `structuredContent`, because SDK v1
 * clients validate structured content against the tool's output schema even on an error.
 * The code and details travel as JSON in the second text block.
 */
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

/**
 * Turns anything thrown into a `ToolFailure` from this code set. Anything else becomes a fixed
 * message, because an upstream error's text can carry a URL with a key in it, or an injection.
 */
export function toToolFailure<Code extends string>(
  error: unknown,
  codes: CodeSet<Code>,
  fallback: FallbackCodes<NoInfer<Code>>
): ToolFailure<Code> {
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
