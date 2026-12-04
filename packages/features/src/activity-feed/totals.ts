import { DEFAULT_LOCALE, formatMoney } from '@cteic/utils';

import type { ActivityItem, ActivityStatus, ActivityTotal } from './types.ts';

export interface SummariseTotalsOptions {
  locale?: string;
  /** Which statuses count towards a total. Defaults to `pending` and `confirmed`, so failures never count. */
  statuses?: readonly ActivityStatus[];
}

const COUNTED_BY_DEFAULT: readonly ActivityStatus[] = ['pending', 'confirmed'];

interface RunningTotal {
  amountMinor: bigint;
  count: number;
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
 * Adds up the amounts of the items, one total per currency, sorted by currency code.
 * Items without an amount are skipped. Sums use `bigint`, so they never lose a cent.
 */
export function summariseTotals(
  items: readonly ActivityItem[],
  options: SummariseTotalsOptions = {}
): ActivityTotal[] {
  const counted = options.statuses ?? COUNTED_BY_DEFAULT;
  const running = new Map<string, RunningTotal>();
  for (const item of items) {
    if (item.amount === undefined || !counted.includes(item.status)) continue;
    const previous = running.get(item.amount.currency) ?? { amountMinor: 0n, count: 0 };
    running.set(item.amount.currency, {
      amountMinor: previous.amountMinor + toBigInt(item.amount.amountMinor),
      count: previous.count + 1,
    });
  }
  const locale = options.locale ?? DEFAULT_LOCALE;
  return [...running.entries()]
    .sort(([a], [b]) => a.localeCompare(b, 'en'))
    .map(([currency, total]) => ({
      currency,
      amountMinor: total.amountMinor,
      formatted: formatMoney(total.amountMinor, currency, { locale }),
      count: total.count,
    }));
}
