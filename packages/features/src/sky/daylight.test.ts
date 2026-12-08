import { describe, expect, it } from 'vitest';

import { isDaylight, isDaylightHour, sunTimes } from './daylight.ts';
import { DONABATE } from './fixtures.ts';

const THREE_MINUTES_MS = 3 * 60 * 1000;

describe('sunTimes', () => {
  it('puts sunrise and sunset at Donabate on the shortest day within three minutes', () => {
    // Ireland is on UTC in December.
    const times = sunTimes('2026-12-21T12:00:00Z', DONABATE);
    const rise = Math.abs((times.sunrise ?? 0) - Date.parse('2026-12-21T08:38:00Z'));
    const set = Math.abs((times.sunset ?? 0) - Date.parse('2026-12-21T16:08:00Z'));
    expect(rise).toBeLessThan(THREE_MINUTES_MS);
    expect(set).toBeLessThan(THREE_MINUTES_MS);
  });

  it('has no sunrise in polar night and a sun that stays up at midsummer', () => {
    const svalbard = { latitude: 78, longitude: 15 };
    expect(sunTimes('2026-12-21T12:00:00Z', svalbard)).toEqual({ allDay: false });
    expect(sunTimes('2026-06-21T12:00:00Z', svalbard)).toEqual({ allDay: true });
  });
});

describe('isDaylight', () => {
  it('switches at the actual sunrise, not the hour', () => {
    const { sunrise } = sunTimes('2026-10-22T12:00:00Z', DONABATE);
    if (sunrise === undefined) throw new Error('Sun times missing');
    expect(isDaylight(sunrise - 1, DONABATE)).toBe(false);
    expect(isDaylight(sunrise + 1, DONABATE)).toBe(true);
  });
});

describe('isDaylightHour', () => {
  const at = (clock: string): string => `2026-12-21T${clock}:00Z`;

  it('counts a December hour only if the whole hour is between sunrise and sunset', () => {
    // Sunrise is about 08:38 and sunset about 16:06.
    expect(isDaylightHour(at('08:00'), DONABATE)).toBe(false);
    expect(isDaylightHour(at('16:00'), DONABATE)).toBe(false);
    expect(isDaylightHour(at('09:00'), DONABATE)).toBe(true);
    expect(isDaylightHour(at('15:00'), DONABATE)).toBe(true);
  });

  it('ends a midsummer day before sunset at about 21:57 Irish time', () => {
    // Irish summer time is UTC+1, so 20:00 UTC is the 21:00 Irish-time hour.
    expect(isDaylightHour('2026-06-21T19:00:00Z', DONABATE)).toBe(true);
    expect(isDaylightHour('2026-06-21T20:00:00Z', DONABATE)).toBe(false);
  });

  it('does not offer the dawn hour when sunrise is early in that hour', () => {
    expect(isDaylightHour('2026-10-22T07:00:00Z', DONABATE)).toBe(false);
    expect(isDaylightHour('2026-10-22T08:00:00Z', DONABATE)).toBe(true);
  });

  it('keeps the whole-hour rule when the hour crosses into a day with no sunset', () => {
    expect(isDaylightHour('2026-05-08T23:45:00Z', { latitude: 71.86, longitude: 0 })).toBe(false);
    expect(isDaylightHour('2026-06-27T23:15:00Z', { latitude: 65.84, longitude: 0 })).toBe(false);
  });

  it('fails closed for an invalid date and polar night, and allows midnight sun', () => {
    expect(isDaylightHour('invalid', DONABATE)).toBe(false);
    const svalbard = { latitude: 78, longitude: 15 };
    expect(isDaylightHour('2026-12-21T12:00:00Z', svalbard)).toBe(false);
    expect(isDaylightHour('2026-06-21T23:00:00Z', svalbard)).toBe(true);
  });
});
