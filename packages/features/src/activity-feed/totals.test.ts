import { describe, expect, it } from 'vitest';

import { ITEMS } from './fixtures.ts';
import { summariseTotals } from './totals.ts';

describe('summariseTotals', () => {
  it('adds up pending and confirmed amounts per currency, skipping failures', () => {
    expect(summariseTotals(ITEMS)).toEqual([
      { currency: 'EUR', amountMinor: -115000n, formatted: '-€1,150.00', count: 2 },
      { currency: 'USD', amountMinor: 1999n, formatted: 'US$19.99', count: 1 },
    ]);
  });

  it('counts the statuses it is asked to count', () => {
    expect(summariseTotals(ITEMS, { statuses: ['failed'] })).toEqual([
      { currency: 'USD', amountMinor: 250000n, formatted: 'US$2,500.00', count: 1 },
    ]);
  });

  it('formats totals in the locale', () => {
    const [euro] = summariseTotals(ITEMS, { locale: 'de-DE' });
    expect(euro?.formatted).toBe('-1.150,00 €');
  });

  it('keeps every digit of large totals', () => {
    const big = ITEMS.map((item) => ({
      ...item,
      status: 'confirmed' as const,
      amount: { amountMinor: 2n ** 62n, currency: 'EUR' },
    }));
    const [total] = summariseTotals(big);
    expect(total?.amountMinor).toBe(5n * 2n ** 62n);
    expect(total?.formatted).toBe('€230,584,300,921,369,395.20');
  });

  it('throws on a numeric amount beyond the safe integer range', () => {
    const unsafe = ITEMS.map((item) => ({
      ...item,
      status: 'confirmed' as const,
      amount: { amountMinor: 2 ** 62, currency: 'EUR' },
    }));
    expect(() => summariseTotals(unsafe)).toThrow(RangeError);
  });

  it('returns no totals when no item has an amount', () => {
    expect(summariseTotals(ITEMS.filter((item) => item.amount === undefined))).toEqual([]);
  });
});
