import { hasHiddenCharacters } from './untrusted.ts';

/** The longest summary a person can read at a glance. */
export const MAX_SUMMARY_LENGTH = 240;

/**
 * A string the server itself owns, marked so a reviewer can find every place one enters a
 * summary: a tool name, a status label, a host from the server's own allow-list, a validated id.
 * Never wrap text that came from outside the server.
 */
export class Trusted {
  readonly #value: string;

  constructor(value: string) {
    this.#value = value;
  }

  toString(): string {
    return this.#value;
  }
}

export function trusted(value: string): Trusted {
  return new Trusted(value);
}

/** A value a summary may contain. A plain string is not one: wrap a server-owned string in `trusted()`. */
export type SummaryValue = number | bigint | boolean | Trusted;

/** One plain sentence the server wrote. Built only by the `summary` tag. */
export class Summary {
  readonly text: string;

  constructor(text: string) {
    assertSummaryText(text);
    this.text = text;
  }
}

/**
 * Builds a summary from a template literal. The literal parts are code the server wrote; every
 * value must be a number, a bigint, a boolean or a `trusted()` string. A raw `string` does not
 * compile, so an upstream message cannot slip into a sentence the model reads as the server's.
 *
 * ```ts
 * summary`Fetched ${byteCount} bytes from ${trusted(service.name)}.`
 * ```
 */
export function summary(parts: TemplateStringsArray, ...values: SummaryValue[]): Summary {
  if (!Object.isFrozen(parts) || !Array.isArray(parts.raw)) {
    throw new TypeError('summary must be called as a tagged template');
  }
  let text = parts[0] ?? '';
  values.forEach((value, index) => {
    text += String(value) + (parts[index + 1] ?? '');
  });
  return new Summary(text);
}

function assertSummaryText(text: string): void {
  if (text.trim() === '') throw new Error('summary is empty');
  if (text.length > MAX_SUMMARY_LENGTH) {
    throw new Error(`summary is longer than ${String(MAX_SUMMARY_LENGTH)} characters`);
  }
  if (/[\n\t]/.test(text) || hasHiddenCharacters(text)) {
    throw new Error('summary must be one line of visible characters');
  }
}
