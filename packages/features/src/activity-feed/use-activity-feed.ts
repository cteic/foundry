'use client';

import { useMemo, useState } from 'react';

import { toDate, type DateInput, type PluralForms } from '@cteic/utils';

import { buildActivityFeed, type ActivityFeedView } from './feed.ts';
import type { ActivityFilter, ActivityItem } from './types.ts';

export interface UseActivityFeedOptions {
  items: readonly ActivityItem[];
  /** The moment that counts as now. Pass it in so the feed renders the same on server and client. */
  now: DateInput;
  timeZone: string;
  locale?: string;
  /** The filter to start with. Change it later with `setFilter`. */
  filter?: ActivityFilter;
  countForms?: PluralForms;
}

export interface ActivityFeed extends ActivityFeedView {
  filter: ActivityFilter;
  setFilter: (filter: ActivityFilter) => void;
}

const NO_FILTER: ActivityFilter = {};

/**
 * State and derived data for an activity feed. It renders nothing: the app maps
 * `sections` and `totals` to its own web or native components.
 */
export function useActivityFeed(options: UseActivityFeedOptions): ActivityFeed {
  const { items, now, timeZone, locale, countForms } = options;
  const [filter, setFilter] = useState<ActivityFilter>(options.filter ?? NO_FILTER);
  const nowTime = toDate(now).getTime();
  const view = useMemo(
    () =>
      buildActivityFeed(items, {
        now: nowTime,
        timeZone,
        filter,
        ...(locale === undefined ? {} : { locale }),
        ...(countForms === undefined ? {} : { countForms }),
      }),
    [items, nowTime, timeZone, locale, filter, countForms]
  );
  return { ...view, filter, setFilter };
}
