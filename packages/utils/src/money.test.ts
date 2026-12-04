import { describe, expect, it } from 'vitest';

import { formatMoney, minorToDecimalString, minorUnitDigits } from './money.ts';

const NBSP = ' ';

describe('minorUnitDigits', () => {
  it.each([
    ['EUR', 2],
    ['USD', 2],
    ['JPY', 0],
    ['KWD', 3],
  ])('%s has %i minor digits', (currency, digits) => {
    expect(minorUnitDigits(currency)).toBe(digits);
  });

  it('throws on a currency code that is not valid', () => {
    expect(() => minorUnitDigits('EURO')).toThrow(RangeError);
  });

  it('throws on a three-letter code that is not a currency', () => {
    expect(() => minorUnitDigits('ZZZ')).toThrow(RangeError);
    expect(() => formatMoney(100, 'ZZZ')).toThrow(RangeError);
  });

  it('accepts a known code in lower case', () => {
    expect(minorUnitDigits('jpy')).toBe(0);
  });
});

describe('minorToDecimalString', () => {
  it.each([
    [0n, 2, '0.00'],
    [5n, 2, '0.05'],
    [-12345n, 2, '-123.45'],
    [1234n, 0, '1234'],
    [1n, 3, '0.001'],
    [2n ** 70n, 2, '11805916207174113034.24'],
  ])('%s with %i digits is %s', (amount, digits, expected) => {
    expect(minorToDecimalString(amount, digits)).toBe(expected);
  });
});

describe('formatMoney', () => {
  it.each([
    ['en-IE', { zero: '€0.00', negative: '-€1,234.50', dollars: 'US$1,234.50' }],
    ['en-US', { zero: '€0.00', negative: '-€1,234.50', dollars: '$1,234.50' }],
    ['de-DE', { zero: `0,00${NBSP}€`, negative: `-1.234,50${NBSP}€`, dollars: `1.234,50${NBSP}$` }],
    ['ga-IE', { zero: '€0.00', negative: '-€1,234.50', dollars: '$1,234.50' }],
  ])('formats zero, a negative and USD in %s', (locale, expected) => {
    expect(formatMoney(0, 'EUR', { locale })).toBe(expected.zero);
    expect(formatMoney(-123450, 'EUR', { locale })).toBe(expected.negative);
    expect(formatMoney(123450n, 'USD', { locale })).toBe(expected.dollars);
  });

  it('defaults to en-IE', () => {
    expect(formatMoney(123450, 'EUR')).toBe('€1,234.50');
  });

  it('uses the minor digits of the currency', () => {
    expect(formatMoney(1234, 'JPY')).toBe('JP¥1,234');
    expect(formatMoney(1234, 'KWD')).toBe(`KWD${NBSP}1.234`);
    expect(formatMoney(1, 'EUR')).toBe('€0.01');
    expect(formatMoney(-1, 'EUR')).toBe('-€0.01');
  });

  it('keeps every digit of a bigint beyond Number.MAX_SAFE_INTEGER', () => {
    expect(formatMoney(2n ** 70n, 'EUR')).toBe('€11,805,916,207,174,113,034.24');
    expect(formatMoney(-(2n ** 70n) + 1n, 'USD', { locale: 'en-US' })).toBe(
      '-$11,805,916,207,174,113,034.23'
    );
  });

  it.each([
    ['code', 'en-IE', `EUR${NBSP}1,234.56`],
    ['name', 'en-IE', '1,234.56 euros'],
    ['code', 'de-DE', `1.234,56${NBSP}EUR`],
    ['name', 'de-DE', '1.234,56 Euro'],
    ['name', 'ga-IE', '1,234.56 euro'],
  ] as const)('shows the currency as a %s in %s', (display, locale, expected) => {
    expect(formatMoney(123456, 'EUR', { locale, display })).toBe(expected);
  });

  it('shows signs as asked', () => {
    expect(formatMoney(0, 'EUR', { signDisplay: 'always' })).toBe('+€0.00');
    expect(formatMoney(500, 'EUR', { signDisplay: 'always' })).toBe('+€5.00');
    expect(formatMoney(0, 'EUR', { signDisplay: 'exceptZero' })).toBe('€0.00');
    expect(formatMoney(-5, 'EUR', { signDisplay: 'never' })).toBe('€0.05');
  });

  it.each([
    ['en-IE', '€1.2K', '€123M'],
    ['de-DE', `1235${NBSP}€`, `123${NBSP}Mio.${NBSP}€`],
    ['ga-IE', '€1.2k', '€123M'],
  ])('formats compact amounts in %s', (locale, thousands, millions) => {
    expect(formatMoney(123456, 'EUR', { locale, compact: true })).toBe(thousands);
    expect(formatMoney(12345678900, 'EUR', { locale, compact: true })).toBe(millions);
  });

  it('refuses a number that is not a whole count of minor units', () => {
    expect(() => formatMoney(12.5, 'EUR')).toThrow(RangeError);
    expect(() => formatMoney(Number.MAX_SAFE_INTEGER + 1, 'EUR')).toThrow(RangeError);
  });
});
