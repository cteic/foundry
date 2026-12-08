/**
 * Text written by someone other than this server: an API body, an upstream error, a memo, page
 * text, a file name. It is returned as data, never as part of a sentence the server writes.
 */

export interface UntrustedText {
  readonly untrusted: true;
  /** A short server-owned label for where the text came from, such as `upstream-body`. */
  readonly source: string;
  readonly text: string;
  /** Characters that would render invisibly or change direction, removed or shown as `[U+XXXX]`. */
  readonly hiddenCharacters: number;
  readonly truncated: boolean;
}

export interface SanitiseOptions {
  /** Cap on the cleaned text in UTF-8 bytes. Default 8 KiB. */
  maxBytes?: number;
  /** `reveal` (default) shows each hidden character as `[U+202E]`; `remove` drops it. */
  hidden?: 'reveal' | 'remove';
  /** Turn tabs and newlines into spaces, for a value shown on one line. Default false. */
  isSingleLine?: boolean;
}

export const DEFAULT_MAX_UNTRUSTED_BYTES = 8192;

const SOURCE_LABEL = /^[a-z0-9][a-z0-9-]{0,39}$/;

/**
 * Controls except tab and newline, format characters (bidi controls and isolates, zero-width
 * characters, tag characters), every default-ignorable code point (variation selectors, Hangul
 * fillers), private use, lone surrogates, noncharacters and the line and paragraph separators.
 */
const HIDDEN =
  /(?![\t\n])[\p{Cc}\p{Cf}\p{Co}\p{Cs}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}\p{Noncharacter_Code_Point}]/gu;

const encoder = new TextEncoder();

export function sanitiseUntrusted(
  raw: string,
  source: string,
  options: SanitiseOptions = {}
): UntrustedText {
  if (!SOURCE_LABEL.test(source)) {
    throw new Error(`untrusted source label must match ${SOURCE_LABEL.source}`);
  }
  let hiddenCharacters = 0;
  const shouldReveal = (options.hidden ?? 'reveal') === 'reveal';
  let text = raw.replace(/\r\n?/g, '\n').replace(HIDDEN, (character) => {
    hiddenCharacters += 1;
    return shouldReveal ? describeCodePoint(character) : '';
  });
  if (options.isSingleLine === true) text = text.replace(/[\t\n]+/g, ' ');
  const capped = truncateUtf8(text, options.maxBytes ?? DEFAULT_MAX_UNTRUSTED_BYTES);
  return {
    untrusted: true,
    source,
    text: capped.text,
    hiddenCharacters,
    truncated: capped.isTruncated,
  };
}

/** Whether a string holds any character that `sanitiseUntrusted` would hide. */
export function hasHiddenCharacters(text: string): boolean {
  return new RegExp(HIDDEN.source, 'u').test(text);
}

export function isUntrustedText(value: unknown): value is UntrustedText {
  return (
    typeof value === 'object' &&
    value !== null &&
    'untrusted' in value &&
    value.untrusted === true &&
    'text' in value &&
    typeof value.text === 'string' &&
    'source' in value &&
    typeof value.source === 'string'
  );
}

function describeCodePoint(character: string): string {
  const codePoint = character.codePointAt(0) ?? 0;
  return `[U+${codePoint.toString(16).toUpperCase().padStart(4, '0')}]`;
}

function truncateUtf8(text: string, maxBytes: number): { text: string; isTruncated: boolean } {
  if (encoder.encode(text).length <= maxBytes) return { text, isTruncated: false };
  let used = 0;
  let out = '';
  for (const character of text) {
    const size = encoder.encode(character).length;
    if (used + size > maxBytes) break;
    used += size;
    out += character;
  }
  return { text: out, isTruncated: true };
}

/** JSON Schema for an `UntrustedText` field, for a server that writes its output schema by hand. */
export const untrustedTextJsonSchema = {
  type: 'object',
  properties: {
    untrusted: { const: true },
    source: { type: 'string' },
    text: { type: 'string' },
    hiddenCharacters: { type: 'integer', minimum: 0 },
    truncated: { type: 'boolean' },
  },
  required: ['untrusted', 'source', 'text', 'hiddenCharacters', 'truncated'],
  additionalProperties: false,
} as const;
