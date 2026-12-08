import { toDate, type DateInput } from '@cteic/utils';

import type { GeoPoint } from './types.ts';

/**
 * Where the sun is in the sky and which part of the day that makes. Sun
 * altitude comes from NOAA's solar position approximation (declination and
 * equation of time, then hour angle, then altitude). It is accurate to a
 * fraction of a degree: plenty for painting light.
 */

export const SKY_PHASES = ['night', 'predawn', 'sunrise', 'day', 'sunset', 'dusk'] as const;
export type SkyPhase = (typeof SKY_PHASES)[number];

export interface SunPosition {
  /** Degrees above the horizon. Negative once the sun has set. */
  altitudeDeg: number;
  /** True before solar noon, while the sun climbs. */
  isRising: boolean;
}

const RAD = Math.PI / 180;
const DAY_MS = 86_400_000;

/** The sun's position at `at`, seen from `location`. */
export function sunPosition(at: DateInput, location: GeoPoint): SunPosition {
  const date = toDate(at);
  const yearStart = Date.UTC(date.getUTCFullYear(), 0, 1);
  const dayOfYear = Math.floor((date.getTime() - yearStart) / DAY_MS);
  const hour = date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600;
  const gamma = ((2 * Math.PI) / 365) * (dayOfYear + (hour - 12) / 24);
  const eqTime =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(gamma) -
      0.032077 * Math.sin(gamma) -
      0.014615 * Math.cos(2 * gamma) -
      0.040849 * Math.sin(2 * gamma));
  const declination =
    0.006918 -
    0.399912 * Math.cos(gamma) +
    0.070257 * Math.sin(gamma) -
    0.006758 * Math.cos(2 * gamma) +
    0.000907 * Math.sin(2 * gamma) -
    0.002697 * Math.cos(3 * gamma) +
    0.00148 * Math.sin(3 * gamma);
  const rawHourAngleDeg = (hour * 60 + eqTime + 4 * location.longitude) / 4 - 180;
  // Wrap into [-180, 180) so the sign means before or after local solar noon at any longitude.
  const hourAngleDeg = ((((rawHourAngleDeg + 180) % 360) + 360) % 360) - 180;
  const latitude = location.latitude * RAD;
  const cosZenith =
    Math.sin(latitude) * Math.sin(declination) +
    Math.cos(latitude) * Math.cos(declination) * Math.cos(hourAngleDeg * RAD);
  const altitudeDeg = 90 - Math.acos(Math.min(1, Math.max(-1, cosZenith))) / RAD;
  return { altitudeDeg, isRising: hourAngleDeg < 0 };
}

/**
 * The part of the day. Twilight ends at 12 degrees below the horizon, and a
 * sun under 10 degrees still colours the sky.
 */
export function skyPhase({ altitudeDeg, isRising }: SunPosition): SkyPhase {
  if (altitudeDeg < -12) return 'night';
  if (altitudeDeg < 0) return isRising ? 'predawn' : 'dusk';
  if (altitudeDeg < 10) return isRising ? 'sunrise' : 'sunset';
  return 'day';
}

/**
 * Sun height from 0 (on or below the horizon) to 1 (at `ceilingDeg` or
 * higher). The default 60 degrees is about the highest the sun climbs over
 * Ireland.
 */
export function sunLift({ altitudeDeg }: SunPosition, ceilingDeg = 60): number {
  return Math.min(1, Math.max(0, altitudeDeg / ceilingDeg));
}

/** True for the phases that draw the moon instead of the sun. */
export function isMoonPhase(phase: SkyPhase): boolean {
  return phase === 'night' || phase === 'predawn' || phase === 'dusk';
}
