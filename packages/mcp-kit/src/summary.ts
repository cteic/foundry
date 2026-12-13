import { hasHiddenCharacters } from './untrusted.ts';

export const MAX_SUMMARY_LENGTH = 240;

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

export type SummaryValue = number | bigint | boolean | Trusted;

const SUMMARY_KEY = Symbol('summary');

export class Summary {
  readonly #text: string;

  constructor(key: symbol, text: string) {
    if (key !== SUMMARY_KEY) throw new TypeError('build a Summary with the summary tag');
    assertSummaryText(text);
    this.#text = text;
  }

  get text(): string {
    return this.#text;
  }
}

export function summary(parts: TemplateStringsArray, ...values: SummaryValue[]): Summary {
  if (!Object.isFrozen(parts) || !Array.isArray(parts.raw)) {
    throw new TypeError('summary must be called as a tagged template');
  }
  let text = parts[0] ?? '';
  values.forEach((value, index) => {
    text += String(value) + (parts[index + 1] ?? '');
  });
  return new Summary(SUMMARY_KEY, text);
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
