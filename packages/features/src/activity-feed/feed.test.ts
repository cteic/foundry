import { describe, expect, it } from 'vitest';

import { buildActivityFeed } from './feed.ts';
import { ITEMS, NOW } from './fixtures.ts';

const DUBLIN = { now: NOW, timeZone: 'Europe/Dublin' };

describe('buildActivityFeed', () => {
  it('groups, totals and counts every item with no filter', () => {
    const feed = buildActivityFeed(ITEMS, DUBLIN);
    expect(feed.sections.map((section) => section.title)).toEqual([
      'Today',
      'Yesterday',
      '1 Dec 2026',
    ]);
    expect(feed.totals.map((total) => total.formatted)).toEqual(['-€1,150.00', 'US$19.99']);
    expect(feed.countLabel).toBe('5 activities');
    expect(feed.isEmpty).toBe(false);
  });

  it('applies the filter before grouping and totals', () => {
    const feed = buildActivityFeed(ITEMS, { ...DUBLIN, filter: { kinds: ['transfer'] } });
    expect(feed.sections.map((section) => section.key)).toEqual(['2026-12-03']);
    expect(feed.totals.map((total) => total.formatted)).toEqual(['-€1,200.00']);
    expect(feed.countLabel).toBe('1 activity');
  });

  it('is empty when nothing passes the filter', () => {
    const feed = buildActivityFeed(ITEMS, { ...DUBLIN, filter: { kinds: ['withdrawal'] } });
    expect(feed).toEqual({ sections: [], totals: [], countLabel: '0 activities', isEmpty: true });
  });

  it('takes custom count wording', () => {
    const countForms = { one: '{count} Eintrag', other: '{count} Einträge' };
    const feed = buildActivityFeed(ITEMS, { ...DUBLIN, locale: 'de-DE', countForms });
    expect(feed.countLabel).toBe('5 Einträge');
  });
});
