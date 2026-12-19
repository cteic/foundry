/** A count on one calendar day. `date` is `YYYY-MM-DD` and has no time zone. */
export interface DailyCount {
  date: string;
  count: number;
}

/** The mean of the counts on a day and the days before it. */
export interface DailyMean {
  date: string;
  mean: number;
  /** How many days the mean covers. Fewer than the window at the start of a series. */
  observedDays: number;
  /** True when the series starts less than a full window before this day. */
  isPartial: boolean;
}

export type BucketSize = 'day' | 'week' | 'month';

/** The counts of one day, one week from Monday, or one calendar month, added up. */
export interface CountBucket {
  /** First day in the bucket that the series covers. */
  start: string;
  /** Last day in the bucket that the series covers. */
  end: string;
  count: number;
}

export interface DateRange {
  /** First day to include. Default: the earliest date given. */
  from?: string;
  /** Last day to include. Default: the latest date given. */
  to?: string;
}

export interface DailySummary {
  total: number;
  /** Calendar days in the series, with or without a count. */
  days: number;
  /** Days with a count above zero. */
  activeDays: number;
  /** `total` over `days`, so a day with nothing counts as zero. */
  meanPerDay: number;
  /** The first day with the highest count. Null when every day is zero. */
  peak: DailyCount | null;
}

const MS_PER_DAY = 86_400_000;
const DAYS_PER_WEEK = 7;
/** 1 January 1970 was a Thursday, three days after a Monday. */
const EPOCH_WEEKDAY = 3;
const MAX_DAYS = 3660;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Days since 1 January 1970 for a `YYYY-MM-DD` date. Null when it is not a real date. */
export function toDayNumber(date: string): number | null {
  const match = ISO_DATE.exec(date);
  if (match === null) {
    return null;
  }
  const time = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const day = time / MS_PER_DAY;
  return fromDayNumber(day) === date ? day : null;
}

/** The `YYYY-MM-DD` date that many days after 1 January 1970. */
export function fromDayNumber(day: number): string {
  return new Date(day * MS_PER_DAY).toISOString().slice(0, 10);
}

function sumByDay(counts: readonly DailyCount[]): Map<number, number> {
  const totals = new Map<number, number>();
  for (const { date, count } of counts) {
    const day = toDayNumber(date);
    if (day !== null && Number.isFinite(count) && count >= 0) {
      totals.set(day, (totals.get(day) ?? 0) + count);
    }
  }
  return totals;
}

function edge(given: string | undefined, fallback: number | null): number | null {
  return given === undefined ? fallback : toDayNumber(given);
}

/**
 * One entry for every calendar day in the range, in order. A day with no
 * count gets zero, and two counts on one day are added together. A date that
 * is not real, and a count that is negative or not a number, is left out.
 * Empty when there is nothing to set the range from.
 */
export function fillDailyCounts(
  counts: readonly DailyCount[],
  range: DateRange = {}
): DailyCount[] {
  const totals = sumByDay(counts);
  const known = [...totals.keys()];
  const hasKnown = known.length > 0;
  const first = edge(range.from, hasKnown ? known.reduce((a, b) => Math.min(a, b)) : null);
  const last = edge(range.to, hasKnown ? known.reduce((a, b) => Math.max(a, b)) : null);
  if (first === null || last === null || last < first) {
    return [];
  }
  if (last - first >= MAX_DAYS) {
    throw new RangeError(`a daily series covers at most ${String(MAX_DAYS)} days`);
  }
  const days: DailyCount[] = [];
  for (let day = first; day <= last; day += 1) {
    days.push({ date: fromDayNumber(day), count: totals.get(day) ?? 0 });
  }
  return days;
}

/**
 * The mean over each day and the days before it, `windowDays` in all. Pass a
 * series with no gaps, as `fillDailyCounts` returns. The first days have
 * fewer days behind them: their mean is over the days there are, and
 * `isPartial` says so. Supply six earlier days to get a full 7-day mean from
 * the first day you show. A window below one day, or not a number, is one day.
 */
export function trailingMean(days: readonly DailyCount[], windowDays = 7): DailyMean[] {
  const size = Number.isFinite(windowDays) ? Math.max(1, Math.floor(windowDays)) : 1;
  let sum = 0;
  return days.map((day, index) => {
    sum += day.count;
    const dropped = days[index - size];
    if (dropped !== undefined) {
      sum -= dropped.count;
    }
    const observedDays = Math.min(index + 1, size);
    return {
      date: day.date,
      mean: sum / observedDays,
      observedDays,
      isPartial: observedDays < size,
    };
  });
}

function bucketKey(date: string, size: BucketSize): string {
  if (size === 'month') {
    return date.slice(0, 7);
  }
  const day = toDayNumber(date) ?? 0;
  if (size === 'day') {
    return String(day);
  }
  return String(Math.floor((day + EPOCH_WEEKDAY) / DAYS_PER_WEEK));
}

/**
 * Add a series with no gaps up by day, by week from Monday, or by calendar
 * month. A bucket cut short by the start or end of the series reports the
 * days it does cover.
 */
export function bucketDailyCounts(days: readonly DailyCount[], size: BucketSize): CountBucket[] {
  const buckets: CountBucket[] = [];
  let currentKey: string | null = null;
  for (const day of days) {
    const key = bucketKey(day.date, size);
    const current = buckets[buckets.length - 1];
    if (current !== undefined && key === currentKey) {
      current.end = day.date;
      current.count += day.count;
    } else {
      buckets.push({ start: day.date, end: day.date, count: day.count });
      currentKey = key;
    }
  }
  return buckets;
}

/** The total, the peak day, the mean per calendar day and the number of days with a count. */
export function summarizeDailyCounts(days: readonly DailyCount[]): DailySummary {
  let total = 0;
  let activeDays = 0;
  let peak: DailyCount | null = null;
  for (const day of days) {
    total += day.count;
    if (day.count > 0) {
      activeDays += 1;
    }
    if (day.count > (peak?.count ?? 0)) {
      peak = { date: day.date, count: day.count };
    }
  }
  const meanPerDay = days.length === 0 ? 0 : total / days.length;
  return { total, days: days.length, activeDays, meanPerDay, peak };
}
