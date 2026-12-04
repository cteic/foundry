import { describe, expect, it } from 'vitest';

import { parseMoney } from './parse-money.ts';

describe('parseMoney', () => {
  it.each([
    ['0', 'en-IE', 0n],
    ['1,234.56', 'en-IE', 123456n],
    ['€1,234.56', 'en-IE', 123456n],
    ['€ 1,234', 'ga-IE', 123400n],
    ['1234.5', 'en-US', 123450n],
    ['1.234,56', 'de-DE', 123456n],
    ['1.234,56 €', 'de-DE', 123456n],
    ['12 345,67', 'fr-FR', 1234567n],
    ['EUR 12', 'en-IE', 1200n],
    ['.5', 'en-IE', 50n],
    ['5.', 'en-IE', 500n],
    ['١٢٣٫٤٥', 'ar-EG', 12345n],
  ])('reads %s in %s', (input, locale, expected) => {
    expect(parseMoney(input, 'EUR', { locale })).toEqual({ ok: true, value: expected });
  });

  it('defaults to en-IE', () => {
    expect(parseMoney('1,000.10', 'EUR')).toEqual({ ok: true, value: 100010n });
  });

  it('reads the locale symbol for another currency', () => {
    expect(parseMoney('US$12.30', 'USD')).toEqual({ ok: true, value: 1230n });
    expect(parseMoney('$12.30', 'USD', { locale: 'en-US' })).toEqual({ ok: true, value: 1230n });
  });

  it.each([
    ['-€5', -500n],
    ['€-5', -500n],
    ['5-', -500n],
    ['−5', -500n],
    ['+5', 500n],
    ['-0', 0n],
  ])('reads the sign in %s', (input, expected) => {
    expect(parseMoney(input, 'EUR')).toEqual({ ok: true, value: expected });
  });

  it('keeps every digit beyond Number.MAX_SAFE_INTEGER', () => {
    expect(parseMoney('99999999999999999999.99', 'EUR')).toEqual({
      ok: true,
      value: 9999999999999999999999n,
    });
  });

  it('uses the minor digits of the currency', () => {
    expect(parseMoney('1,234', 'JPY')).toEqual({ ok: true, value: 1234n });
    expect(parseMoney('1.234', 'KWD')).toEqual({ ok: true, value: 1234n });
  });

  it.each([
    ['1.005', 'EUR', 101n],
    ['1.004', 'EUR', 100n],
    ['-1.005', 'EUR', -101n],
    ['1.5', 'JPY', 2n],
    ['1.2345', 'KWD', 1235n],
    ['0.1', 'EUR', 10n],
  ])('rounds %s %s half away from zero', (input, currency, expected) => {
    expect(parseMoney(input, currency)).toEqual({ ok: true, value: expected });
  });

  it('rejects extra decimal places when asked', () => {
    expect(parseMoney('1.005', 'EUR', { excessDigits: 'reject' })).toEqual({
      ok: false,
      reason: 'too-many-decimals',
    });
    expect(parseMoney('1.000', 'EUR', { excessDigits: 'reject' })).toEqual({
      ok: true,
      value: 100n,
    });
  });

  it.each([
    ['', 'en-IE', 'empty'],
    ['   ', 'en-IE', 'empty'],
    ['abc', 'en-IE', 'invalid-number'],
    ['--5', 'en-IE', 'invalid-number'],
    ['-5-', 'en-IE', 'invalid-number'],
    ['1.2.3', 'en-IE', 'invalid-number'],
    ['1e5', 'en-IE', 'invalid-number'],
    ['(5)', 'en-IE', 'invalid-number'],
    ['1,5', 'en-IE', 'invalid-grouping'],
    ['1,23,456', 'en-IE', 'invalid-grouping'],
    ['1.5', 'de-DE', 'invalid-grouping'],
    ['12.50', 'de-DE', 'invalid-grouping'],
  ])('fails on %s in %s with %s', (input, locale, reason) => {
    expect(parseMoney(input, 'EUR', { locale })).toEqual({ ok: false, reason });
  });

  it('fails on a currency code that is not valid', () => {
    expect(parseMoney('1', 'EURO')).toEqual({ ok: false, reason: 'invalid-currency' });
  });

  it('fails on a three-letter code that is not a currency', () => {
    expect(parseMoney('1', 'ZZZ')).toEqual({ ok: false, reason: 'invalid-currency' });
    expect(parseMoney('1', 'eur')).toEqual({ ok: true, value: 100n });
  });

  it('ignores direction marks around Arabic money', () => {
    expect(parseMoney('\u200F١٢٣٫٤٥ €', 'EUR', { locale: 'ar-EG' })).toEqual({
      ok: true,
      value: 12345n,
    });
    expect(parseMoney('\u061C-١٢٣٫٤٥ €', 'EUR', { locale: 'ar-EG' })).toEqual({
      ok: true,
      value: -12345n,
    });
    expect(parseMoney('\u200F--١ €', 'EUR', { locale: 'ar-EG' })).toEqual({
      ok: false,
      reason: 'invalid-number',
    });
  });

  it('fails on a locale that is not valid', () => {
    expect(parseMoney('1', 'EUR', { locale: 'en_IE!' })).toEqual({
      ok: false,
      reason: 'invalid-locale',
    });
  });
});
