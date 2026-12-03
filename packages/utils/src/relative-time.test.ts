import { describe, expect, it } from 'vitest';

import { formatRelativeTime } from './relative-time.ts';

const NOW = '2026-12-03T09:30:00Z';

describe('formatRelativeTime', () => {
  it.each([
    ['2026-12-03T09:30:00Z', 'now'],
    ['2026-12-03T09:29:30Z', '30 seconds ago'],
    ['2026-12-03T09:27:00Z', '3 minutes ago'],
    ['2026-12-03T08:30:01Z', '59 minutes ago'],
    ['2026-12-03T08:30:00Z', '1 hour ago'],
    ['2026-12-02T09:30:00Z', 'yesterday'],
    ['2026-12-01T09:30:00Z', '2 days ago'],
    ['2026-11-20T09:30:00Z', 'last week'],
    ['2026-09-03T09:30:00Z', '3 months ago'],
    ['2024-12-03T09:30:00Z', '2 years ago'],
    ['2026-12-03T09:35:00Z', 'in 5 minutes'],
    ['2026-12-04T09:30:00Z', 'tomorrow'],
  ])('describes %s as %s in en-IE', (date, expected) => {
    expect(formatRelativeTime(date, NOW)).toBe(expected);
  });

  it.each([
    ['de-DE', 'vor 3 Minuten', 'gestern'],
    ['ga-IE', '3 nóiméad ó shin', 'inné'],
    ['en-US', '3 minutes ago', 'yesterday'],
  ])('speaks %s', (locale, minutes, yesterday) => {
    expect(formatRelativeTime('2026-12-03T09:27:00Z', NOW, { locale })).toBe(minutes);
    expect(formatRelativeTime('2026-12-02T09:30:00Z', NOW, { locale })).toBe(yesterday);
  });

  it('uses numbers only when asked', () => {
    expect(formatRelativeTime('2026-12-02T09:30:00Z', NOW, { numeric: 'always' })).toBe(
      '1 day ago'
    );
    expect(formatRelativeTime(NOW, NOW, { numeric: 'always' })).toBe('in 0 seconds');
  });

  it('has a short style', () => {
    expect(formatRelativeTime('2026-12-03T09:27:00Z', NOW, { style: 'short' })).toBe('3 min ago');
  });

  it('accepts Date objects and timestamps', () => {
    const now = new Date(NOW);
    expect(formatRelativeTime(now.getTime() - 3 * 60 * 1000, now)).toBe('3 minutes ago');
  });
});
