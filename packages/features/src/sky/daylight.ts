import { toDate, type DateInput } from '@cteic/utils';

import type { GeoPoint } from './types.ts';

/**
 * Sunrise and sunset from latitude, longitude and date, with NOAA's simplified
 * sunrise equation. Accurate to a couple of minutes, which is plenty for
 * deciding whether an hour is light enough to be outside.
 */

const DEG = Math.PI / 180;
const MS_PER_DAY = 86_400_000;
const J2000 = 2_451_545;
const UNIX_EPOCH_JD = 2_440_587.5;
const HOUR_MS = 3_600_000;

/** The sun's centre 0.833 degrees below the horizon: refraction plus its radius. */
const SUNRISE_ALTITUDE_DEG = -0.833;

export interface SunTimes {
  /** Epoch milliseconds. Undefined in polar night or midnight sun, when there is no sunrise. */
  sunrise?: number;
  sunset?: number;
  /** True when the sun stays up all day. */
  allDay: boolean;
}

function toJulianDay(ms: number): number {
  return ms / MS_PER_DAY + UNIX_EPOCH_JD;
}

function fromJulianDay(jd: number): number {
  return (jd - UNIX_EPOCH_JD) * MS_PER_DAY;
}

function timeOrNaN(input: DateInput): number {
  try {
    return toDate(input).getTime();
  } catch {
    return Number.NaN;
  }
}

/** Sun times for the solar day `cycle` days after J2000. */
function sunTimesForCycle(cycle: number, location: GeoPoint): SunTimes {
  const meanSolarNoon = cycle - location.longitude / 360;
  const anomaly = (357.5291 + 0.98560028 * meanSolarNoon) % 360;
  const m = anomaly * DEG;
  const centre = 1.9148 * Math.sin(m) + 0.02 * Math.sin(2 * m) + 0.0003 * Math.sin(3 * m);
  const eclipticLongitude = ((anomaly + centre + 180 + 102.9372) % 360) * DEG;
  const transit =
    J2000 + meanSolarNoon + 0.0053 * Math.sin(m) - 0.0069 * Math.sin(2 * eclipticLongitude);
  const declination = Math.asin(Math.sin(eclipticLongitude) * Math.sin(23.4397 * DEG));
  const phi = location.latitude * DEG;
  const cosHourAngle =
    (Math.sin(SUNRISE_ALTITUDE_DEG * DEG) - Math.sin(phi) * Math.sin(declination)) /
    (Math.cos(phi) * Math.cos(declination));
  if (cosHourAngle > 1) return { allDay: false };
  if (cosHourAngle < -1) return { allDay: true };
  const halfDay = Math.acos(cosHourAngle) / DEG / 360;
  return {
    sunrise: fromJulianDay(transit - halfDay),
    sunset: fromJulianDay(transit + halfDay),
    allDay: false,
  };
}

function cycleAt(ms: number, location: GeoPoint): number {
  return Math.round(toJulianDay(ms) - J2000 - 0.0009 + location.longitude / 360);
}

function firstInstantOfCycle(cycle: number, location: GeoPoint): number {
  return fromJulianDay(cycle - 0.5 + J2000 + 0.0009 - location.longitude / 360);
}

/** Sunrise and sunset for the solar day around `at`. */
export function sunTimes(at: DateInput, location: GeoPoint): SunTimes {
  return sunTimesForCycle(cycleAt(toDate(at).getTime(), location), location);
}

function isLitThroughout(from: number, to: number, times: SunTimes): boolean {
  if (times.allDay) return true;
  if (times.sunrise === undefined || times.sunset === undefined) return false;
  return from >= times.sunrise && to <= times.sunset;
}

/** True when `at` falls between sunrise and sunset. */
export function isDaylight(at: DateInput, location: GeoPoint): boolean {
  const ms = toDate(at).getTime();
  const times = sunTimes(ms, location);
  if (times.allDay) return true;
  if (times.sunrise === undefined || times.sunset === undefined) return false;
  return ms >= times.sunrise && ms <= times.sunset;
}

/**
 * True only when the whole hour starting at `hourStart` is in daylight. Use it
 * for hourly recommendations, so a partly lit hour never invites a start
 * before sunrise or an end after sunset. Use `isDaylight` to switch at the
 * actual sun times. False for a date it cannot read.
 */
export function isDaylightHour(hourStart: DateInput, location: GeoPoint): boolean {
  const start = timeOrNaN(hourStart);
  if (Number.isNaN(start)) return false;
  const end = start + HOUR_MS;
  const first = cycleAt(start, location);
  const last = cycleAt(end, location);
  if (first === last) return isLitThroughout(start, end, sunTimesForCycle(first, location));
  const boundary = firstInstantOfCycle(last, location);
  return (
    isLitThroughout(start, boundary, sunTimesForCycle(first, location)) &&
    isLitThroughout(boundary, end, sunTimesForCycle(last, location))
  );
}
