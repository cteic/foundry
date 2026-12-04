import { describe, expect, it } from 'vitest';

import { ITEMS, NOW } from './fixtures.ts';
import { groupByDay } from './group.ts';

function outline(sections: ReturnType<typeof groupByDay>) {
  return sections.map((section) => ({
    key: section.key,
    kind: section.kind,
    title: section.title,
    ids: section.items.map((item) => item.id),
  }));
}

describe('groupByDay', () => {
  it('makes one section per day, newest first, in Dublin', () => {
    expect(outline(groupByDay(ITEMS, { now: NOW, timeZone: 'Europe/Dublin' }))).toEqual([
      { key: '2026-12-03', kind: 'today', title: 'Today', ids: ['a4', 'a2'] },
      { key: '2026-12-02', kind: 'yesterday', title: 'Yesterday', ids: ['a1'] },
      { key: '2026-12-01', kind: 'date', title: '1 Dec 2026', ids: ['a3', 'a5'] },
    ]);
  });

  it('moves the day boundary with the time zone', () => {
    // 18:00 UTC on 2 December is 03:00 on 3 December in Tokyo.
    const sections = groupByDay(ITEMS, { now: NOW, timeZone: 'Asia/Tokyo' });
    expect(outline(sections)).toEqual([
      { key: '2026-12-03', kind: 'today', title: 'Today', ids: ['a4', 'a2', 'a1'] },
      { key: '2026-12-01', kind: 'date', title: '1 Dec 2026', ids: ['a3', 'a5'] },
    ]);
  });

  it('titles sections in the locale', () => {
    const sections = groupByDay(ITEMS, { now: NOW, timeZone: 'Europe/Berlin', locale: 'de-DE' });
    expect(sections.map((section) => section.title)).toEqual(['Heute', 'Gestern', '01.12.2026']);
  });

  it('titles sections in Irish', () => {
    const sections = groupByDay(ITEMS, { now: NOW, timeZone: 'Europe/Dublin', locale: 'ga-IE' });
    expect(sections.map((section) => section.title)).toEqual(['Inniu', 'Inné', '1 Noll 2026']);
  });

  it('uses the day before today as yesterday across a clock change', () => {
    const now = '2026-10-26T09:00:00Z';
    const items = [{ ...firstItem(), timestamp: '2026-10-25T00:30:00Z' }];
    expect(groupByDay(items, { now, timeZone: 'Europe/Dublin' })[0]?.kind).toBe('yesterday');
  });

  it('keeps one section per day when a clock change makes the days interleave', () => {
    const base = ITEMS[0];
    if (base === undefined) throw new Error('ITEMS is empty');
    const items = [
      { ...base, id: 'late', timestamp: '2009-11-01T03:30:00Z' },
      { ...base, id: 'middle', timestamp: '2009-11-01T03:00:00Z' },
      { ...base, id: 'early', timestamp: '2009-11-01T02:30:30Z' },
    ];
    const sections = groupByDay(items, {
      now: '2009-11-01T12:00:00Z',
      timeZone: 'America/St_Johns',
    });
    expect(outline(sections)).toEqual([
      { key: '2009-11-01', kind: 'today', title: 'Today', ids: ['late', 'early'] },
      { key: '2009-10-31', kind: 'yesterday', title: 'Yesterday', ids: ['middle'] },
    ]);
  });

  it('returns no sections for no items', () => {
    expect(groupByDay([], { now: NOW, timeZone: 'Europe/Dublin' })).toEqual([]);
  });
});

function firstItem() {
  const [item] = ITEMS;
  if (item === undefined) throw new Error('The fixture list is empty');
  return item;
}
