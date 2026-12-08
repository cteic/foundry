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

/** Sunrise and sunset for the solar day around `at`. */
export function sunTimes(at: DateInput, location: GeoPoint): SunTimes {
  const ms = toDate(at).getTime();
  const cycle = Math.round(toJulianDay(ms) - J2000 - 0.0009 + location.longitude / 360);
  return sunTimesForCycle(cycle, location);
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
  const times = sunTimes(start + HOUR_MS / 2, location);
  // Near polar day the hour can cross into a solar day with a sunset, so check both ends too.
  if (times.allDay) return isDaylight(start, location) && isDaylight(start + HOUR_MS, location);
  if (times.sunrise === undefined || times.sunset === undefined) return false;
  return start >= times.sunrise && start + HOUR_MS <= times.sunset;
}
