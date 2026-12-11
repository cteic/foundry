export interface UntrustedText {
  readonly untrusted: true;
  readonly source: string;
  readonly text: string;
  readonly hiddenCharacters: number;
  readonly truncated: boolean;
}

export interface SanitiseOptions {
  maxBytes?: number;
  hidden?: 'reveal' | 'remove';
  isSingleLine?: boolean;
}

export const DEFAULT_MAX_UNTRUSTED_BYTES = 8192;

const SOURCE_LABEL = /^[a-z0-9][a-z0-9-]{0,39}$/;

const HIDDEN =
  /(?![\t\n])[\p{Cc}\p{Cf}\p{Co}\p{Cs}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}\p{Noncharacter_Code_Point}]/gu;

const encoder = new TextEncoder();

export function sanitiseUntrusted(
  raw: string,
  source: string,
  options: SanitiseOptions = {}
): UntrustedText {
  assertSourceLabel(source);
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_UNTRUSTED_BYTES;
  if (!isNonNegativeInteger(maxBytes)) {
    throw new Error('maxBytes must be a non-negative integer');
  }
  let hiddenCharacters = 0;
  const shouldReveal = (options.hidden ?? 'reveal') === 'reveal';
  let text = raw.replace(/\r\n?/g, '\n').replace(HIDDEN, (character) => {
    hiddenCharacters += 1;
    return shouldReveal ? describeCodePoint(character) : '';
  });
  if (options.isSingleLine === true) text = text.replace(/[\t\n]+/g, ' ');
  const capped = truncateUtf8(text, maxBytes);
  return {
    untrusted: true,
    source,
    text: capped.text,
    hiddenCharacters,
    truncated: capped.isTruncated,
  };
}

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
    typeof value.source === 'string' &&
    hasSanitisationMetadata(value)
  );
}

function hasSanitisationMetadata(value: object): boolean {
  return (
    'hiddenCharacters' in value &&
    isNonNegativeInteger(value.hiddenCharacters) &&
    'truncated' in value &&
    typeof value.truncated === 'boolean'
  );
}

export function assertSourceLabel(source: unknown): asserts source is string {
  if (typeof source !== 'string' || !SOURCE_LABEL.test(source)) {
    throw new Error(`untrusted source label must match ${SOURCE_LABEL.source}`);
  }
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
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
