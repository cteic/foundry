import { DEFAULT_LOCALE, pluralise, type DateInput, type PluralForms } from '@cteic/utils';

import { filterActivity } from './filter.ts';
import { groupByDay } from './group.ts';
import { summariseTotals } from './totals.ts';
import type { ActivityFilter, ActivityItem, ActivitySection, ActivityTotal } from './types.ts';

export interface BuildActivityFeedOptions {
  now: DateInput;
  timeZone: string;
  locale?: string;
  filter?: ActivityFilter;
  /** Wording for `countLabel`. Defaults to `{count} activity` and `{count} activities`. */
  countForms?: PluralForms;
}

export interface ActivityFeedView {
  /** The filtered items, one section per day, newest first. */
  sections: ActivitySection[];
  /** Totals per currency over the filtered items. */
  totals: ActivityTotal[];
  /** How many items pass the filter, such as `'3 activities'`. */
  countLabel: string;
  /** True when no item passes the filter. */
  isEmpty: boolean;
}

const DEFAULT_COUNT_FORMS: PluralForms = { one: '{count} activity', other: '{count} activities' };

/** Filters, groups and totals a list of activity items in one pass. A pure function. */
export function buildActivityFeed(
  items: readonly ActivityItem[],
  options: BuildActivityFeedOptions
): ActivityFeedView {
  const locale = options.locale ?? DEFAULT_LOCALE;
  const visible = filterActivity(items, options.filter ?? {});
  return {
    sections: groupByDay(visible, { now: options.now, timeZone: options.timeZone, locale }),
    totals: summariseTotals(visible, { locale }),
    countLabel: pluralise(visible.length, options.countForms ?? DEFAULT_COUNT_FORMS, locale),
    isEmpty: visible.length === 0,
  };
}
