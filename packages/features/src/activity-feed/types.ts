export const ACTIVITY_STATUSES = ['pending', 'confirmed', 'failed'] as const;

export type ActivityStatus = (typeof ACTIVITY_STATUSES)[number];

/** True when a value from an API or storage is a known activity status. */
export function isActivityStatus(value: unknown): value is ActivityStatus {
  return ACTIVITY_STATUSES.some((status) => status === value);
}

/** Money in minor units, such as cents, with its ISO 4217 currency code. */
export interface ActivityAmount {
  amountMinor: bigint | number;
  currency: string;
}

export interface ActivityItem {
  id: string;
  /** What happened, such as `'deposit'` or `'transfer'`. The app decides the set of kinds. */
  kind: string;
  title: string;
  amount?: ActivityAmount;
  status: ActivityStatus;
  /** When it happened, as an ISO 8601 string such as `'2026-12-03T09:30:00Z'`. */
  timestamp: string;
}

/** Which items to show. A missing or empty list allows every value. */
export interface ActivityFilter {
  statuses?: readonly ActivityStatus[];
  kinds?: readonly string[];
}

export type ActivitySectionKind = 'today' | 'yesterday' | 'date';

export interface ActivitySection {
  /** The calendar day as `'YYYY-MM-DD'` in the feed's time zone. Use it as a list key. */
  key: string;
  /** Says whether the title is a relative day name or a formatted date. */
  kind: ActivitySectionKind;
  /** `'Today'`, `'Yesterday'` or a date such as `'1 Dec 2026'`, in the feed's locale. */
  title: string;
  /** Newest first. */
  items: ActivityItem[];
}

export interface ActivityTotal {
  currency: string;
  amountMinor: bigint;
  /** The total formatted for the feed's locale, such as `'€1,234.50'`. */
  formatted: string;
  /** How many items went into the total. */
  count: number;
}
