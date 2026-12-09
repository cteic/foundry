import { toDate, type DateInput } from '@cteic/utils';

import { sunTimes, type SunTimes } from './daylight.ts';
import { moonPhase, type MoonPhase } from './moon.ts';
import { isMoonPhase, skyPhase, sunLift, sunPosition, type SkyPhase } from './sun.ts';
import type { GeoPoint } from './types.ts';

export interface SkyOptions extends GeoPoint {
  /** The moment to draw. Pass it in so server and client draw the same sky. */
  now: DateInput;
  /** The sun altitude that counts as a full lift of 1. Defaults to 60 degrees. */
  liftCeilingDeg?: number | undefined;
}

/** Everything a scene needs to draw the sky at one moment. Colours stay in each app. */
export interface Sky {
  phase: SkyPhase;
  altitudeDeg: number;
  isRising: boolean;
  /** Sun height from 0 (on the horizon) to 1 (at the ceiling). */
  lift: number;
  /** Which disc to draw: the moon at night and in twilight, the sun otherwise. */
  disc: 'sun' | 'moon';
  moon: MoonPhase;
  sunTimes: SunTimes;
}

/** The sky at `now` over a place: phase, sun height, disc, moon and the day's sun times. */
export function skyAt(options: SkyOptions): Sky {
  const { now, latitude, longitude, liftCeilingDeg } = options;
  const at = toDate(now).getTime();
  const location = { latitude, longitude };
  const sun = sunPosition(at, location);
  const phase = skyPhase(sun);
  return {
    phase,
    altitudeDeg: sun.altitudeDeg,
    isRising: sun.isRising,
    lift: sunLift(sun, liftCeilingDeg),
    disc: isMoonPhase(phase) ? 'moon' : 'sun',
    moon: moonPhase(at, location),
    sunTimes: sunTimes(at, location),
  };
}
