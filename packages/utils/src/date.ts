import { DEFAULT_LOCALE } from './locale.ts';

/** A `Date`, a millisecond timestamp, or an ISO 8601 string such as `'2026-12-03T09:30:00Z'`. */
export type DateInput = Date | number | string;

export type DateStyle = 'full' | 'long' | 'medium' | 'short';

export interface FormatDateOptions {
  locale?: string;
  /** An IANA time zone such as `'Europe/Dublin'`. Required, so output never depends on the machine. */
  timeZone: string;
  /** Defaults to `medium`. */
  dateStyle?: DateStyle;
  /** Leave it out to show the date only. */
  timeStyle?: DateStyle;
}

const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/;

const DAY_MS = 86_400_000;

/** Turns any `DateInput` into a `Date`. Throws a RangeError when the input is not a valid date. */
export function toDate(input: DateInput): Date {
  if (typeof input === 'string' && !ISO_INSTANT.test(input)) {
    throw new RangeError(`Invalid date: ${input}. A date string needs a time and Z or an offset.`);
  }
  const date = input instanceof Date ? new Date(input.getTime()) : new Date(input);
  if (Number.isNaN(date.getTime())) throw new RangeError(`Invalid date: ${String(input)}`);
  return date;
}

/**
 * `formatDate('2026-12-03T09:30:00Z', { timeZone: 'Europe/Dublin' })` returns `'3 Dec 2026'`.
 */
export function formatDate(date: DateInput, options: FormatDateOptions): string {
  return new Intl.DateTimeFormat(options.locale ?? DEFAULT_LOCALE, {
    timeZone: options.timeZone,
    dateStyle: options.dateStyle ?? 'medium',
    ...(options.timeStyle === undefined ? {} : { timeStyle: options.timeStyle }),
  }).format(toDate(date));
}

interface WallClock {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

function wallClock(instant: number, timeZone: string): WallClock {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(instant);
  function read(type: Intl.DateTimeFormatPartTypes): number {
    return Number(parts.find((part) => part.type === type)?.value ?? '0');
  }
  return {
    year: read('year'),
    month: read('month'),
    day: read('day'),
    hour: read('hour'),
    minute: read('minute'),
    second: read('second'),
  };
}

function utcMilliseconds(clock: WallClock): number {
  const date = new Date(0);
  date.setUTCFullYear(clock.year, clock.month - 1, clock.day);
  date.setUTCHours(clock.hour, clock.minute, clock.second, 0);
  return date.getTime();
}

/** How far the time zone's wall clock is ahead of UTC at an instant, in milliseconds. */
function offsetAt(instant: number, timeZone: string): number {
  const asUtc = utcMilliseconds(wallClock(instant, timeZone));
  return asUtc - Math.floor(instant / 1000) * 1000;
}

function isMidnightOn(instant: number, dayKey: string, timeZone: string): boolean {
  const clock = wallClock(instant, timeZone);
  return (
    clock.hour === 0 &&
    clock.minute === 0 &&
    clock.second === 0 &&
    toDayKey(instant, timeZone) === dayKey
  );
}

function pad(value: number, length: number): string {
  return String(value).padStart(length, '0');
}

/**
 * The calendar day of an instant in a time zone, as `'YYYY-MM-DD'`. Use it as a grouping key.
 *
 * `toDayKey('2026-12-03T23:30:00Z', 'Asia/Tokyo')` returns `'2026-12-04'`.
 */
export function toDayKey(date: DateInput, timeZone: string): string {
  const clock = wallClock(toDate(date).getTime(), timeZone);
  return `${pad(clock.year, 4)}-${pad(clock.month, 2)}-${pad(clock.day, 2)}`;
}

/**
 * The first instant of the calendar day that contains `date`, in a time zone.
 * On a day where a clock change skips midnight, it returns the first time that exists.
 */
export function startOfDay(date: DateInput, timeZone: string): Date {
  const clock = wallClock(toDate(date).getTime(), timeZone);
  const midnightAsUtc = utcMilliseconds({ ...clock, hour: 0, minute: 0, second: 0 });
  const dayKey = toDayKey(midnightAsUtc, 'UTC');
  const firstGuess = midnightAsUtc - offsetAt(midnightAsUtc, timeZone);
  const secondGuess = midnightAsUtc - offsetAt(firstGuess, timeZone);
  const midnights = [midnightAsUtc - DAY_MS, firstGuess, midnightAsUtc + DAY_MS]
    .map((instant) => midnightAsUtc - offsetAt(instant, timeZone))
    .concat(secondGuess)
    .filter((instant) => isMidnightOn(instant, dayKey, timeZone));
  if (midnights.length > 0) {
    return new Date(Math.min(...midnights));
  }
  if (toDayKey(secondGuess, timeZone) === dayKey) {
    return new Date(secondGuess);
  }
  // Midnight does not exist on this day: the clocks jumped from 23:59 to 01:00.
  // The offset from before the jump lands on the jump itself, the first time that exists.
  return new Date(midnightAsUtc - offsetAt(secondGuess, timeZone));
}

/** True when both instants fall on the same calendar day in the time zone. */
export function isSameDay(a: DateInput, b: DateInput, timeZone: string): boolean {
  return toDayKey(a, timeZone) === toDayKey(b, timeZone);
}
