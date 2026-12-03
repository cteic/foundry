import type { ActivityFilter, ActivityItem } from './types.ts';

function allows<T>(allowed: readonly T[] | undefined, value: T): boolean {
  return allowed === undefined || allowed.length === 0 || allowed.includes(value);
}

/** Keeps the items whose status and kind the filter allows. An empty filter keeps everything. */
export function filterActivity(
  items: readonly ActivityItem[],
  filter: ActivityFilter
): ActivityItem[] {
  return items.filter(
    (item) => allows(filter.statuses, item.status) && allows(filter.kinds, item.kind)
  );
}

/** Returns a new array, newest first. Items with the same timestamp keep their order. */
export function sortNewestFirst(items: readonly ActivityItem[]): ActivityItem[] {
  return [...items].sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
}
