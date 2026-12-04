import { DEFAULT_LOCALE } from './locale.ts';
import { isKnownCurrency, minorUnitDigits } from './money.ts';

export type ParseMoneyFailureReason =
  | 'empty'
  | 'invalid-locale'
  | 'invalid-currency'
  | 'invalid-number'
  | 'invalid-grouping'
  | 'too-many-decimals';

export interface ParseMoneySuccess {
  ok: true;
  /** The amount in minor units, such as cents. */
  value: bigint;
}

export interface ParseMoneyFailure {
  ok: false;
  reason: ParseMoneyFailureReason;
}

export type ParseMoneyResult = ParseMoneySuccess | ParseMoneyFailure;

export interface ParseMoneyOptions {
  locale?: string;
  /**
   * What to do with more decimal places than the currency has, such as `1.005` for EUR.
   * `round` rounds half away from zero. `reject` fails with `too-many-decimals`. Defaults to `round`.
   */
  excessDigits?: 'round' | 'reject';
}

interface LocaleSymbols {
  group: string;
  decimal: string;
  digits: Map<string, string>;
  currencyTokens: string[];
}

interface Affixes {
  core: string;
  isNegative: boolean;
  isValid: boolean;
}

const SPACES = [' ', ' ', ' '];
const APOSTROPHES = ["'", '’'];
const MINUS_SIGNS = ['-', '−'];
const DIRECTION_MARKS = /[\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/g;

function stripDirectionMarks(text: string): string {
  return text.replace(DIRECTION_MARKS, '');
}

function partValue(parts: Intl.NumberFormatPart[], type: Intl.NumberFormatPartTypes): string {
  return parts.find((part) => part.type === type)?.value ?? '';
}

function currencyTokens(locale: string, currency: string): string[] {
  const displays = [
    'symbol',
    'narrowSymbol',
    'code',
  ] satisfies Intl.NumberFormatOptions['currencyDisplay'][];
  const tokens = displays.map((currencyDisplay) => {
    const formatter = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      currencyDisplay,
    });
    return partValue(formatter.formatToParts(1), 'currency');
  });
  tokens.push(currency.toUpperCase());
  return [...new Set(tokens.map(stripDirectionMarks))]
    .filter((token) => token !== '')
    .sort((a, b) => b.length - a.length);
}

function localeSymbols(locale: string, currency: string): LocaleSymbols {
  const parts = new Intl.NumberFormat(locale).formatToParts(1234567.5);
  const plain = new Intl.NumberFormat(locale, { useGrouping: false });
  const digits = new Map<string, string>();
  for (let digit = 0; digit <= 9; digit += 1) {
    digits.set(stripDirectionMarks(plain.format(digit)), String(digit));
  }
  return {
    group: stripDirectionMarks(partValue(parts, 'group')),
    decimal: stripDirectionMarks(partValue(parts, 'decimal')),
    digits,
    currencyTokens: currencyTokens(locale, currency),
  };
}

function peelStart(text: string, tokens: string[]): [string, string] {
  const first = text.charAt(0);
  if (/\s/.test(first) || MINUS_SIGNS.includes(first) || first === '+') {
    return [first, text.slice(1)];
  }
  const token = tokens.find((candidate) => text.startsWith(candidate));
  return token === undefined ? ['', text] : [token, text.slice(token.length)];
}

function peelEnd(text: string, tokens: string[]): [string, string] {
  const last = text.charAt(text.length - 1);
  if (/\s/.test(last) || MINUS_SIGNS.includes(last) || last === '+') {
    return [last, text.slice(0, -1)];
  }
  const token = tokens.find((candidate) => text.endsWith(candidate));
  return token === undefined ? ['', text] : [token, text.slice(0, text.length - token.length)];
}

/** Removes whitespace, signs and currency symbols from both ends and counts the signs. */
function stripAffixes(input: string, tokens: string[]): Affixes {
  let text = input;
  const peeled: string[] = [];
  for (const peel of [peelStart, peelEnd]) {
    let [piece, rest] = peel(text, tokens);
    while (piece !== '') {
      peeled.push(piece);
      text = rest;
      [piece, rest] = peel(text, tokens);
    }
  }
  const minusCount = peeled.filter((piece) => MINUS_SIGNS.includes(piece)).length;
  const plusCount = peeled.filter((piece) => piece === '+').length;
  return { core: text, isNegative: minusCount === 1, isValid: minusCount + plusCount <= 1 };
}

function normaliseCharacters(core: string, symbols: LocaleSymbols): string {
  const isSpaceGroup = SPACES.includes(symbols.group);
  const isApostropheGroup = APOSTROPHES.includes(symbols.group);
  return Array.from(core)
    .map((character) => {
      if (isSpaceGroup && SPACES.includes(character)) return symbols.group;
      if (isApostropheGroup && APOSTROPHES.includes(character)) return symbols.group;
      return symbols.digits.get(character) ?? character;
    })
    .join('');
}

function parseInteger(integer: string, group: string): { whole: string } | ParseMoneyFailureReason {
  if (group === '' || !integer.includes(group)) {
    return /^\d*$/.test(integer) ? { whole: integer } : 'invalid-number';
  }
  const groups = integer.split(group);
  if (!groups.every((part) => /^\d*$/.test(part))) return 'invalid-number';
  const [head = '', ...tail] = groups;
  const isGroupedInThrees = /^\d{1,3}$/.test(head) && tail.every((part) => /^\d{3}$/.test(part));
  return isGroupedInThrees ? { whole: groups.join('') } : 'invalid-grouping';
}

interface Decimal {
  whole: string;
  fraction: string;
}

function toMinor(
  { whole, fraction }: Decimal,
  digits: number,
  options: ParseMoneyOptions
): bigint | ParseMoneyFailureReason {
  const extra = fraction.slice(digits);
  if (/[1-9]/.test(extra) && options.excessDigits === 'reject') return 'too-many-decimals';
  const kept = fraction.slice(0, digits).padEnd(digits, '0');
  // Half away from zero: the sign is applied afterwards, so rounding the magnitude up is enough.
  const roundUp = extra.charAt(0) >= '5' ? 1n : 0n;
  return BigInt(`${whole === '' ? '0' : whole}${kept}`) + roundUp;
}

function splitDecimal(core: string, symbols: LocaleSymbols): Decimal | ParseMoneyFailureReason {
  const pieces = core.split(symbols.decimal);
  if (pieces.length > 2) return 'invalid-number';
  const [integerText = '', fraction = ''] = pieces;
  if (integerText === '' && fraction === '') return 'invalid-number';
  if (!/^\d*$/.test(fraction)) return 'invalid-number';
  const integer = parseInteger(integerText, symbols.group);
  return typeof integer === 'string' ? integer : { whole: integer.whole, fraction };
}

function symbolsFor(locale: string, currency: string): LocaleSymbols | ParseMoneyFailureReason {
  try {
    Intl.getCanonicalLocales(locale);
  } catch {
    return 'invalid-locale';
  }
  if (!isKnownCurrency(currency)) return 'invalid-currency';
  try {
    return localeSymbols(locale, currency);
  } catch {
    return 'invalid-currency';
  }
}

/**
 * Turns money a person typed into an integer amount in minor units, using the separators of a locale.
 *
 * `parseMoney('1,234.56', 'EUR')` returns `{ ok: true, value: 123456n }`.
 * `parseMoney('1.234,56', 'EUR', { locale: 'de-DE' })` returns the same.
 * Bad input returns `{ ok: false, reason }`. It never throws, and it never uses floating-point maths.
 */
export function parseMoney(
  input: string,
  currency: string,
  options: ParseMoneyOptions = {}
): ParseMoneyResult {
  const symbols = symbolsFor(options.locale ?? DEFAULT_LOCALE, currency);
  if (typeof symbols === 'string') return { ok: false, reason: symbols };
  if (input.trim() === '') return { ok: false, reason: 'empty' };
  const affixes = stripAffixes(stripDirectionMarks(input), symbols.currencyTokens);
  if (!affixes.isValid) return { ok: false, reason: 'invalid-number' };
  const decimal = splitDecimal(normaliseCharacters(affixes.core, symbols), symbols);
  if (typeof decimal === 'string') return { ok: false, reason: decimal };
  const minor = toMinor(decimal, minorUnitDigits(currency), options);
  if (typeof minor === 'string') return { ok: false, reason: minor };
  return { ok: true, value: affixes.isNegative ? -minor : minor };
}
