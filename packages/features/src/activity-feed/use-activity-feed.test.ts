// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ITEMS, NOW } from './fixtures.ts';
import { useActivityFeed, type UseActivityFeedOptions } from './use-activity-feed.ts';

const OPTIONS: UseActivityFeedOptions = { items: ITEMS, now: NOW, timeZone: 'Europe/Dublin' };

describe('useActivityFeed', () => {
  it('returns sections, totals and an empty filter', () => {
    const { result } = renderHook(() => useActivityFeed(OPTIONS));
    expect(result.current.sections.map((section) => section.title)).toEqual([
      'Today',
      'Yesterday',
      '1 Dec 2026',
    ]);
    expect(result.current.totals.map((total) => total.formatted)).toEqual([
      '-€1,150.00',
      'US$19.99',
    ]);
    expect(result.current.filter).toEqual({});
    expect(result.current.isEmpty).toBe(false);
  });

  it('starts from the filter it is given', () => {
    const { result } = renderHook(() =>
      useActivityFeed({ ...OPTIONS, filter: { statuses: ['failed'] } })
    );
    expect(
      result.current.sections.flatMap((section) => section.items.map((item) => item.id))
    ).toEqual(['a3']);
  });

  it('updates sections and totals when the filter changes', () => {
    const { result } = renderHook(() => useActivityFeed(OPTIONS));
    act(() => {
      result.current.setFilter({ kinds: ['transfer'] });
    });
    expect(result.current.filter).toEqual({ kinds: ['transfer'] });
    expect(result.current.sections.map((section) => section.key)).toEqual(['2026-12-03']);
    expect(result.current.totals.map((total) => total.formatted)).toEqual(['-€1,200.00']);
    expect(result.current.countLabel).toBe('1 activity');
  });

  it('reports an empty feed', () => {
    const { result } = renderHook(() => useActivityFeed(OPTIONS));
    act(() => {
      result.current.setFilter({ kinds: ['withdrawal'] });
    });
    expect(result.current.isEmpty).toBe(true);
    expect(result.current.sections).toEqual([]);
  });

  it('follows new items and a new now from the caller', () => {
    const { result, rerender } = renderHook(
      (options: UseActivityFeedOptions) => useActivityFeed(options),
      {
        initialProps: OPTIONS,
      }
    );
    rerender({ ...OPTIONS, now: '2026-12-04T09:30:00Z' });
    expect(result.current.sections.map((section) => section.title)).toEqual([
      'Yesterday',
      '2 Dec 2026',
      '1 Dec 2026',
    ]);
    rerender({ ...OPTIONS, items: [] });
    expect(result.current.isEmpty).toBe(true);
  });

  it('keeps the same view object when nothing changes', () => {
    const { result, rerender } = renderHook(() => useActivityFeed(OPTIONS));
    const first = result.current.sections;
    rerender();
    expect(result.current.sections).toBe(first);
  });
});
