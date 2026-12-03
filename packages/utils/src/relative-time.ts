import { toDate, type DateInput } from './date.ts';
import { DEFAULT_LOCALE } from './locale.ts';

export interface FormatRelativeTimeOptions {
  locale?: string;
  /** `auto` says `yesterday` and `now`. `always` says `1 day ago` and `0 seconds ago`. Defaults to `auto`. */
  numeric?: 'auto' | 'always';
  /** `long` gives `3 minutes ago`. `short` gives `3 min. ago`. Defaults to `long`. */
  style?: 'long' | 'short' | 'narrow';
}

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;
const MONTH = 30 * DAY;
const YEAR = 365 * DAY;

/** The largest unit that fits, from smallest to largest threshold. */
const UNITS: readonly (readonly [Intl.RelativeTimeFormatUnit, number, number])[] = [
  ['second', SECOND, MINUTE],
  ['minute', MINUTE, HOUR],
  ['hour', HOUR, DAY],
  ['day', DAY, WEEK],
  ['week', WEEK, MONTH],
  ['month', MONTH, YEAR],
  ['year', YEAR, Number.POSITIVE_INFINITY],
];

/**
 * Says how long ago, or how far ahead, `date` is from `now`, counting whole units.
 * `now` is a parameter so the output is the same on every run.
 *
 * `formatRelativeTime('2026-12-03T09:27:00Z', '2026-12-03T09:30:00Z')` returns `'3 minutes ago'`.
 */
export function formatRelativeTime(
  date: DateInput,
  now: DateInput,
  options: FormatRelativeTimeOptions = {}
): string {
  const elapsed = toDate(date).getTime() - toDate(now).getTime();
  const magnitude = Math.abs(elapsed);
  const [unit, size] = UNITS.find(([, , limit]) => magnitude < limit) ?? ['year', YEAR];
  // Math.trunc keeps 59.9 minutes as 59 minutes, never rounding up to 60. Adding 0 turns -0 into 0.
  const count = Math.trunc(elapsed / size) + 0;
  return new Intl.RelativeTimeFormat(options.locale ?? DEFAULT_LOCALE, {
    numeric: options.numeric ?? 'auto',
    style: options.style ?? 'long',
  }).format(count, unit);
}
