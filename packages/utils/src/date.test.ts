import { describe, expect, it } from 'vitest';

import { formatDate, isSameDay, startOfDay, toDate, toDayKey } from './date.ts';

const MORNING = '2026-12-03T09:30:00Z';

describe('toDate', () => {
  it('accepts a Date, a timestamp and an ISO string', () => {
    const expected = Date.parse(MORNING);
    expect(toDate(new Date(expected)).getTime()).toBe(expected);
    expect(toDate(expected).getTime()).toBe(expected);
    expect(toDate(MORNING).getTime()).toBe(expected);
  });

  it('throws on an invalid date', () => {
    expect(() => toDate('not a date')).toThrow(RangeError);
  });

  it('accepts a string with an explicit offset', () => {
    expect(toDate('2026-12-03T10:30:00+01:00').toISOString()).toBe('2026-12-03T09:30:00.000Z');
  });

  it.each(['2026-12-03T00:30:00', '2026-12-03T00:30', '2026-12-03', 'Dec 3, 2026'])(
    'throws on %s, which has no Z or offset',
    (input) => {
      expect(() => toDate(input)).toThrow(RangeError);
      expect(() => toDayKey(input, 'Asia/Tokyo')).toThrow(RangeError);
    }
  );
});

describe('formatDate', () => {
  it.each([
    ['full', 'Thursday 3 December 2026'],
    ['long', '3 December 2026'],
    ['medium', '3 Dec 2026'],
    ['short', '03/12/2026'],
  ] as const)('formats the %s style in en-IE', (dateStyle, expected) => {
    expect(formatDate(MORNING, { timeZone: 'Europe/Dublin', dateStyle })).toBe(expected);
  });

  it.each([
    ['en-US', 'America/New_York', 'Dec 3, 2026'],
    ['de-DE', 'Europe/Berlin', '03.12.2026'],
    ['ga-IE', 'Europe/Dublin', '3 Noll 2026'],
  ])('formats the medium style in %s', (locale, timeZone, expected) => {
    expect(formatDate(MORNING, { locale, timeZone })).toBe(expected);
  });

  it('adds the time when asked', () => {
    expect(formatDate(MORNING, { timeZone: 'Europe/Dublin', timeStyle: 'short' })).toBe(
      '3 Dec 2026, 09:30'
    );
  });

  it('uses the calendar day of the time zone', () => {
    expect(formatDate('2026-12-03T23:30:00Z', { timeZone: 'Asia/Tokyo' })).toBe('4 Dec 2026');
  });
});

describe('toDayKey', () => {
  it('names the calendar day in the time zone', () => {
    expect(toDayKey('2026-12-03T23:30:00Z', 'Europe/Dublin')).toBe('2026-12-03');
    expect(toDayKey('2026-12-03T23:30:00Z', 'Asia/Tokyo')).toBe('2026-12-04');
  });
});

describe('startOfDay', () => {
  it.each([
    [MORNING, 'Europe/Dublin', '2026-12-03T00:00:00.000Z'],
    [MORNING, 'America/New_York', '2026-12-03T05:00:00.000Z'],
    ['2026-12-03T23:30:00Z', 'Asia/Tokyo', '2026-12-03T15:00:00.000Z'],
    ['2026-12-03T00:00:00Z', 'Asia/Kolkata', '2026-12-02T18:30:00.000Z'],
  ])('finds midnight for %s in %s', (date, timeZone, expected) => {
    expect(startOfDay(date, timeZone).toISOString()).toBe(expected);
  });

  it.each([
    ['2026-03-29T12:00:00Z', 'Europe/Dublin', '2026-03-29T00:00:00.000Z'],
    ['2026-10-25T12:00:00Z', 'Europe/Dublin', '2026-10-24T23:00:00.000Z'],
    ['2026-03-08T12:00:00Z', 'America/New_York', '2026-03-08T05:00:00.000Z'],
  ])('handles the clock change on %s in %s', (date, timeZone, expected) => {
    expect(startOfDay(date, timeZone).toISOString()).toBe(expected);
  });

  it('keeps years below 100', () => {
    expect(startOfDay('0099-01-01T12:00:00Z', 'UTC').toISOString()).toBe(
      '0099-01-01T00:00:00.000Z'
    );
    expect(startOfDay('0099-06-01T12:00:00Z', 'Europe/Dublin').toISOString()).toBe(
      '0099-06-01T00:25:21.000Z'
    );
  });

  it('returns the first midnight on a day when midnight happens twice', () => {
    expect(startOfDay('2021-10-29T12:00:00Z', 'Asia/Amman').toISOString()).toBe(
      '2021-10-28T21:00:00.000Z'
    );
  });

  it('returns 01:00 on a day when the clocks skipped midnight', () => {
    expect(startOfDay('2018-11-04T12:00:00Z', 'America/Sao_Paulo').toISOString()).toBe(
      '2018-11-04T03:00:00.000Z'
    );
  });
});

describe('isSameDay', () => {
  it('compares calendar days in the time zone', () => {
    const late = '2026-12-03T23:30:00Z';
    const early = '2026-12-03T01:00:00Z';
    expect(isSameDay(late, early, 'Europe/Dublin')).toBe(true);
    expect(isSameDay(late, early, 'Asia/Tokyo')).toBe(false);
  });
});
