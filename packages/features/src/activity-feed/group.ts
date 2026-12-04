import { DEFAULT_LOCALE, formatDate, startOfDay, toDayKey, type DateInput } from '@cteic/utils';

import { sortNewestFirst } from './filter.ts';
import type { ActivityItem, ActivitySection, ActivitySectionKind } from './types.ts';

export interface GroupByDayOptions {
  /** The moment that counts as now. Decides which day is today. */
  now: DateInput;
  /** An IANA time zone such as `'Europe/Dublin'`. Decides where one day ends and the next starts. */
  timeZone: string;
  locale?: string;
}

function capitalise(text: string, locale: string): string {
  return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
}

function relativeDayName(offset: number, locale: string): string {
  const name = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(offset, 'day');
  return capitalise(name, locale);
}

interface SectionHeading {
  kind: ActivitySectionKind;
  title: string;
}

interface HeadingContext {
  today: string;
  yesterday: string;
  timeZone: string;
  locale: string;
}

function headingFor(item: ActivityItem, key: string, context: HeadingContext): SectionHeading {
  if (key === context.today) return { kind: 'today', title: relativeDayName(0, context.locale) };
  if (key === context.yesterday) {
    return { kind: 'yesterday', title: relativeDayName(-1, context.locale) };
  }
  const title = formatDate(item.timestamp, { locale: context.locale, timeZone: context.timeZone });
  return { kind: 'date', title };
}

function headingContext(options: GroupByDayOptions): HeadingContext {
  const today = startOfDay(options.now, options.timeZone);
  return {
    today: toDayKey(today, options.timeZone),
    // One millisecond before today starts is the last moment of yesterday.
    yesterday: toDayKey(today.getTime() - 1, options.timeZone),
    timeZone: options.timeZone,
    locale: options.locale ?? DEFAULT_LOCALE,
  };
}

/**
 * Splits items into one section per calendar day in a time zone, newest day first.
 * Sections are titled `'Today'`, `'Yesterday'` or a formatted date, in the locale.
 */
export function groupByDay(
  items: readonly ActivityItem[],
  options: GroupByDayOptions
): ActivitySection[] {
  const context = headingContext(options);
  const sections = new Map<string, ActivitySection>();
  for (const item of sortNewestFirst(items)) {
    const key = toDayKey(item.timestamp, options.timeZone);
    const current = sections.get(key);
    if (current === undefined) {
      sections.set(key, { key, ...headingFor(item, key, context), items: [item] });
    } else {
      current.items.push(item);
    }
  }
  return [...sections.values()].sort((a, b) => b.key.localeCompare(a.key, 'en'));
}
