import { describe, expect, it } from 'vitest';

import { seasonFor } from './season.ts';

const dublin = { timeZone: 'Europe/Dublin' };

describe('seasonFor', () => {
  it.each([
    ['2026-10-14T12:00:00Z', null],
    ['2026-10-15T12:00:00Z', 'bats'],
    ['2026-11-02T12:00:00Z', 'bats'],
    ['2026-11-03T12:00:00Z', null],
    ['2026-12-01T12:00:00Z', 'snow'],
    ['2027-01-06T12:00:00Z', 'snow'],
    ['2027-01-07T12:00:00Z', null],
  ])('reads %s as %s in Dublin', (iso, season) => {
    expect(seasonFor(new Date(iso), dublin)).toBe(season);
  });

  it('decides the day in the given time zone', () => {
    const date = new Date('2026-11-30T20:00:00Z');
    expect(seasonFor(date, dublin)).toBeNull();
    expect(seasonFor(date, { timeZone: 'Asia/Tokyo' })).toBe('snow');
  });

  it('takes custom windows, first match first', () => {
    const windows = [
      { season: 'bats', from: { month: 6, day: 1 }, to: { month: 6, day: 30 } },
      { season: 'snow', from: { month: 6, day: 10 }, to: { month: 6, day: 12 } },
    ] as const;
    expect(seasonFor(new Date('2026-06-11T12:00:00Z'), { ...dublin, windows })).toBe('bats');
  });
});
