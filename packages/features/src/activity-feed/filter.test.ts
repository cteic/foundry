import { describe, expect, it } from 'vitest';

import { filterActivity, sortNewestFirst } from './filter.ts';
import { ITEMS } from './fixtures.ts';
import { isActivityStatus } from './types.ts';

function ids(items: readonly { id: string }[]): string[] {
  return items.map((item) => item.id);
}

describe('sortNewestFirst', () => {
  it('puts the newest item first', () => {
    expect(ids(sortNewestFirst(ITEMS))).toEqual(['a4', 'a2', 'a1', 'a3', 'a5']);
  });

  it('leaves the input alone', () => {
    const before = ids(ITEMS);
    sortNewestFirst(ITEMS);
    expect(ids(ITEMS)).toEqual(before);
  });

  it('keeps the order of items with the same timestamp', () => {
    const same = ['x', 'y', 'z'].map((id) => ({
      id,
      kind: 'note',
      title: id,
      status: 'confirmed' as const,
      timestamp: '2026-12-03T09:00:00Z',
    }));
    expect(ids(sortNewestFirst(same))).toEqual(['x', 'y', 'z']);
  });
});

describe('filterActivity', () => {
  it('keeps everything with an empty filter', () => {
    expect(ids(filterActivity(ITEMS, {}))).toEqual(['a1', 'a2', 'a3', 'a4', 'a5']);
    expect(ids(filterActivity(ITEMS, { statuses: [], kinds: [] }))).toHaveLength(5);
  });

  it('filters by status', () => {
    expect(ids(filterActivity(ITEMS, { statuses: ['failed'] }))).toEqual(['a3']);
    expect(ids(filterActivity(ITEMS, { statuses: ['pending', 'failed'] }))).toEqual(['a2', 'a3']);
  });

  it('filters by kind', () => {
    expect(ids(filterActivity(ITEMS, { kinds: ['deposit'] }))).toEqual(['a1', 'a3', 'a5']);
  });

  it('needs both the status and the kind to match', () => {
    expect(ids(filterActivity(ITEMS, { statuses: ['confirmed'], kinds: ['deposit'] }))).toEqual([
      'a1',
      'a5',
    ]);
  });
});

describe('isActivityStatus', () => {
  it('accepts the three statuses and nothing else', () => {
    expect(['pending', 'confirmed', 'failed'].every(isActivityStatus)).toBe(true);
    expect(isActivityStatus('done')).toBe(false);
    expect(isActivityStatus(undefined)).toBe(false);
  });
});
