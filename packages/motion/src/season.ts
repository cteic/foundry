export const SEASONS = ['snow', 'bats'] as const;

export type Season = (typeof SEASONS)[number];

/** A calendar day. `month` runs from 1 for January to 12 for December. */
export interface MonthDay {
  month: number;
  day: number;
}

/** Both ends are included. A window may cross New Year, such as 1 Dec to 6 Jan. */
export interface SeasonWindow {
  season: Season;
  from: MonthDay;
  to: MonthDay;
}

export const defaultSeasonWindows: readonly SeasonWindow[] = [
  { season: 'bats', from: { month: 10, day: 15 }, to: { month: 11, day: 2 } },
  { season: 'snow', from: { month: 12, day: 1 }, to: { month: 1, day: 6 } },
];

export interface SeasonForOptions {
  /** IANA time zone that decides which calendar day `date` falls on, such as `'Europe/Dublin'`. */
  timeZone: string;
  windows?: readonly SeasonWindow[];
}

function dayKey({ month, day }: MonthDay): number {
  return month * 100 + day;
}

function monthDayIn(date: Date, timeZone: string): MonthDay {
  const parts = new Intl.DateTimeFormat('en-IE', {
    timeZone,
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(date);
  const month = Number(parts.find((part) => part.type === 'month')?.value);
  const day = Number(parts.find((part) => part.type === 'day')?.value);
  return { month, day };
}

function inWindow(key: number, { from, to }: SeasonWindow): boolean {
  const start = dayKey(from);
  const end = dayKey(to);
  return start <= end ? key >= start && key <= end : key >= start || key <= end;
}

/**
 * The season whose window holds `date` in `timeZone`, or `null` out of season.
 *
 * It takes the date as a parameter and never reads the clock, so a test can
 * pass any day. The first matching window wins.
 */
export function seasonFor(
  date: Date,
  { timeZone, windows = defaultSeasonWindows }: SeasonForOptions
): Season | null {
  const key = dayKey(monthDayIn(date, timeZone));
  return windows.find((window) => inWindow(key, window))?.season ?? null;
}
