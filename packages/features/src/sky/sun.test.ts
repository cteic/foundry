import { describe, expect, it } from 'vitest';

import { DONABATE, HOWTH, SYDNEY } from './fixtures.ts';
import { isMoonPhase, SKY_PHASES, skyPhase, sunLift, sunPosition } from './sun.ts';
import type { GeoPoint } from './types.ts';

function phaseAt(iso: string, location: GeoPoint = HOWTH): string {
  return skyPhase(sunPosition(iso, location));
}

describe('skyPhase over Howth', () => {
  it('is day at midsummer noon and night at midwinter midnight', () => {
    expect(phaseAt('2026-06-21T12:30:00Z')).toBe('day');
    expect(phaseAt('2026-12-21T00:00:00Z')).toBe('night');
  });

  it('tells sunrise from sunset by the direction the sun moves', () => {
    // Sunrise in Howth on 8 December is about 08:30 UTC, sunset about 16:05 UTC.
    expect(phaseAt('2026-12-08T08:45:00Z')).toBe('sunrise');
    expect(phaseAt('2026-12-08T15:50:00Z')).toBe('sunset');
  });

  it('tells pre-dawn twilight from dusk', () => {
    expect(phaseAt('2026-12-08T08:00:00Z')).toBe('predawn');
    expect(phaseAt('2026-12-08T16:40:00Z')).toBe('dusk');
  });
});

describe('skyPhase over Donabate', () => {
  it.each([
    ['a June pre-dawn hour', '2026-06-21T03:40:00Z', 'predawn'],
    ['a June sunrise hour', '2026-06-21T04:30:00Z', 'sunrise'],
    ['a June midday', '2026-06-21T12:00:00Z', 'day'],
    ['a June late evening', '2026-06-21T19:50:00Z', 'sunset'],
    ['a December midnight', '2026-12-21T00:00:00Z', 'night'],
    ['a December noon, despite the low sun', '2026-12-21T12:00:00Z', 'day'],
    ['a late November sunrise', '2026-11-27T08:20:00Z', 'sunrise'],
  ])('makes %s the %s phase', (_label, iso, phase) => {
    expect(phaseAt(iso, DONABATE)).toBe(phase);
  });
});

describe('skyPhase far from Greenwich', () => {
  it('makes dawn in Sydney predawn, though it is the previous evening in UTC', () => {
    expect(phaseAt('2026-12-21T18:30:00Z', SYDNEY)).toBe('predawn');
  });

  it('makes evening in Hawaii sunset, though it is the next morning in UTC', () => {
    expect(phaseAt('2026-06-21T04:30:00Z', { latitude: 21.3, longitude: -157.8 })).toBe('sunset');
  });
});

describe('sunLift', () => {
  it('lifts the sun higher in summer than in winter', () => {
    const summer = sunLift(sunPosition('2026-06-21T12:30:00Z', HOWTH));
    const winter = sunLift(sunPosition('2026-12-21T12:30:00Z', HOWTH));
    expect(summer).toBeGreaterThan(0.9);
    expect(winter).toBeLessThan(0.3);
    expect(winter).toBeGreaterThan(0);
  });

  it('is 0 below the horizon and 1 at or above the ceiling', () => {
    expect(sunLift({ altitudeDeg: -5, isRising: true })).toBe(0);
    expect(sunLift({ altitudeDeg: 50, isRising: false }, 45)).toBe(1);
    expect(sunLift({ altitudeDeg: 30, isRising: false }, 60)).toBe(0.5);
  });
});

describe('isMoonPhase', () => {
  it('draws the moon at night and in twilight only', () => {
    expect(SKY_PHASES.filter(isMoonPhase)).toEqual(['night', 'predawn', 'dusk']);
  });
});
