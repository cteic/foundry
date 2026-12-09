'use client';

import { useMemo } from 'react';

import { toDate } from '@cteic/utils';

import { skyAt, type Sky, type SkyOptions } from '../sky/sky.ts';

export type UseSkyOptions = SkyOptions;

/**
 * The sky at `now` over a place, for a scene to paint. It renders nothing and
 * holds no colours: the app maps `phase`, `lift`, `disc` and `moon` to its own
 * palette. Pass a new `now` to move the sky on.
 */
export function useSky(options: UseSkyOptions): Sky {
  const { now, latitude, longitude, liftCeilingDeg } = options;
  const at = toDate(now).getTime();
  return useMemo(
    () => skyAt({ now: at, latitude, longitude, liftCeilingDeg }),
    [at, latitude, longitude, liftCeilingDeg]
  );
}
