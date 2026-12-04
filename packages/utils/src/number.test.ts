import { describe, expect, it } from 'vitest';

import { formatCompactNumber, formatNumber, formatPercent } from './number.ts';

const NBSP = ' ';

describe('formatNumber', () => {
  it('groups digits for the locale', () => {
    expect(formatNumber(1234567.891)).toBe('1,234,567.891');
    expect(formatNumber(1234567.891, { locale: 'de-DE' })).toBe('1.234.567,891');
    expect(formatNumber(1234567.891, { locale: 'ga-IE' })).toBe('1,234,567.891');
  });

  it('formats a bigint exactly', () => {
    expect(formatNumber(12n ** 20n)).toBe('3,833,759,992,447,475,122,176');
  });

  it('applies fraction digit limits', () => {
    expect(formatNumber(3.14159, { maximumFractionDigits: 2 })).toBe('3.14');
    expect(formatNumber(3, { minimumFractionDigits: 2 })).toBe('3.00');
  });

  it('shows signs as asked', () => {
    expect(formatNumber(-0.5, { signDisplay: 'always' })).toBe('-0.5');
    expect(formatNumber(5, { signDisplay: 'always' })).toBe('+5');
  });
});

describe('formatPercent', () => {
  it('reads 0.125 as 12.5 percent', () => {
    expect(formatPercent(0.125)).toBe('12.5%');
    expect(formatPercent(0.125, { locale: 'en-US' })).toBe('12.5%');
    expect(formatPercent(0.125, { locale: 'de-DE' })).toBe(`12,5${NBSP}%`);
    expect(formatPercent(0.125, { locale: 'ga-IE' })).toBe('12.5%');
  });

  it('shows one decimal place at most by default', () => {
    expect(formatPercent(1)).toBe('100%');
    expect(formatPercent(0.12345)).toBe('12.3%');
    expect(formatPercent(0.12345, { maximumFractionDigits: 2 })).toBe('12.35%');
  });

  it('raises the default maximum to a larger minimum', () => {
    expect(formatPercent(0.125, { minimumFractionDigits: 2 })).toBe('12.50%');
    expect(formatPercent(0.125, { minimumFractionDigits: 0 })).toBe('12.5%');
  });

  it('shows signs as asked', () => {
    expect(formatPercent(-0.05, { signDisplay: 'always' })).toBe('-5%');
    expect(formatPercent(0.05, { signDisplay: 'always' })).toBe('+5%');
  });
});

describe('formatCompactNumber', () => {
  it('shortens large numbers', () => {
    expect(formatCompactNumber(999)).toBe('999');
    expect(formatCompactNumber(1234)).toBe('1.2K');
    expect(formatCompactNumber(1234567)).toBe('1.2M');
    expect(formatCompactNumber(1234, { locale: 'ga-IE' })).toBe('1.2k');
    expect(formatCompactNumber(1234567, { locale: 'de-DE' })).toBe(`1,2${NBSP}Mio.`);
  });

  it('spells the unit out in the long form', () => {
    expect(formatCompactNumber(1234, { display: 'long' })).toBe('1.2 thousand');
  });
});
