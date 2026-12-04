import { DEFAULT_LOCALE } from './locale.ts';

export type MoneyDisplay = 'symbol' | 'code' | 'name';

export type SignDisplay = 'auto' | 'never' | 'always' | 'exceptZero' | 'negative';

export interface FormatMoneyOptions {
  locale?: string;
  /** How to show the currency: `€`, `EUR` or `euros`. Defaults to `symbol`. */
  display?: MoneyDisplay;
  /** When to show a plus or minus sign. Defaults to `auto`: minus for negatives only. */
  signDisplay?: SignDisplay;
  /** Short form for large amounts, such as `€1.2K`. */
  compact?: boolean;
}

let knownCurrencies: Set<string> | undefined;

export function isKnownCurrency(currency: string): boolean {
  knownCurrencies ??= new Set(Intl.supportedValuesOf('currency'));
  return knownCurrencies.has(currency.toUpperCase());
}

/**
 * The number of digits after the decimal point for a currency: 2 for EUR, 0 for JPY, 3 for KWD.
 * Throws a RangeError when the currency code is not valid.
 */
export function minorUnitDigits(currency: string): number {
  if (!isKnownCurrency(currency)) throw new RangeError(`Unknown currency code: ${currency}`);
  const formatter = new Intl.NumberFormat('en', { style: 'currency', currency });
  return formatter.resolvedOptions().maximumFractionDigits ?? 2;
}

/**
 * Turns an integer amount in minor units into an exact decimal string.
 * `minorToDecimalString(-12345n, 2)` returns `'-123.45'`. No floating-point maths is involved.
 */
export function minorToDecimalString(amountMinor: bigint, digits: number): string {
  const isNegative = amountMinor < 0n;
  const magnitude = (isNegative ? -amountMinor : amountMinor).toString().padStart(digits + 1, '0');
  const split = magnitude.length - digits;
  const whole = magnitude.slice(0, split);
  const fraction = magnitude.slice(split);
  const sign = isNegative ? '-' : '';
  return digits === 0 ? `${sign}${whole}` : `${sign}${whole}.${fraction}`;
}

function isDecimalString(value: string): value is Intl.StringNumericLiteral {
  return /^-?\d+(?:\.\d+)?$/.test(value);
}

function toBigInt(amountMinor: bigint | number): bigint {
  if (typeof amountMinor === 'bigint') return amountMinor;
  if (!Number.isSafeInteger(amountMinor)) {
    throw new RangeError(
      `Money is an integer number of minor units. Got ${String(amountMinor)}. Pass a bigint for amounts beyond Number.MAX_SAFE_INTEGER.`
    );
  }
  return BigInt(amountMinor);
}

/**
 * Formats an amount held in minor units (cents) as money in a locale.
 *
 * `formatMoney(123450, 'EUR')` returns `'€1,234.50'`.
 * Throws a RangeError for a non-integer number or an unknown currency code.
 */
export function formatMoney(
  amountMinor: bigint | number,
  currency: string,
  options: FormatMoneyOptions = {}
): string {
  const digits = minorUnitDigits(currency);
  const decimal = minorToDecimalString(toBigInt(amountMinor), digits);
  const formatter = new Intl.NumberFormat(options.locale ?? DEFAULT_LOCALE, {
    style: 'currency',
    currency,
    currencyDisplay: options.display ?? 'symbol',
    signDisplay: options.signDisplay ?? 'auto',
    ...(options.compact === true ? { notation: 'compact' } : {}),
  });
  if (!isDecimalString(decimal)) throw new RangeError(`Not a decimal amount: ${decimal}`);
  // A decimal string keeps every digit, so amounts beyond Number.MAX_SAFE_INTEGER stay exact.
  return formatter.format(decimal);
}
