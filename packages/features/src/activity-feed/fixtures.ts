import type { ActivityItem } from './types.ts';

/** Thursday 3 December 2026, 09:30 in Dublin. Tests pass it as `now`. */
export const NOW = '2026-12-03T09:30:00Z';

/** A small feed across three days in Dublin, deliberately out of order. */
export const ITEMS: readonly ActivityItem[] = [
  {
    id: 'a1',
    kind: 'deposit',
    title: 'Card top-up',
    amount: { amountMinor: 5000, currency: 'EUR' },
    status: 'confirmed',
    timestamp: '2026-12-02T18:00:00Z',
  },
  {
    id: 'a2',
    kind: 'transfer',
    title: 'Rent',
    amount: { amountMinor: -120000, currency: 'EUR' },
    status: 'pending',
    timestamp: '2026-12-03T08:00:00Z',
  },
  {
    id: 'a3',
    kind: 'deposit',
    title: 'Salary',
    amount: { amountMinor: 250000n, currency: 'USD' },
    status: 'failed',
    timestamp: '2026-12-01T12:00:00Z',
  },
  {
    id: 'a4',
    kind: 'note',
    title: 'Profile updated',
    status: 'confirmed',
    timestamp: '2026-12-03T09:00:00Z',
  },
  {
    id: 'a5',
    kind: 'deposit',
    title: 'Refund',
    amount: { amountMinor: 1999, currency: 'USD' },
    status: 'confirmed',
    timestamp: '2026-12-01T09:00:00Z',
  },
];
