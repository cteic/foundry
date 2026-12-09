import { describe, expect, it } from 'vitest';

import { DONABATE, HOWTH } from './fixtures.ts';
import { skyAt } from './sky.ts';

describe('skyAt', () => {
  it('draws a moon over Donabate before a June dawn', () => {
    const sky = skyAt({ now: '2026-06-21T03:40:00Z', ...DONABATE });
    expect(sky).toMatchObject({ phase: 'predawn', disc: 'moon', isRising: true, lift: 0 });
  });

  it('draws the sun at a December midday over Howth, low in the sky', () => {
    const sky = skyAt({ now: '2026-12-21T12:30:00Z', ...HOWTH });
    expect(sky.phase).toBe('day');
    expect(sky.disc).toBe('sun');
    expect(sky.lift).toBeGreaterThan(0);
    expect(sky.lift).toBeLessThan(0.3);
  });

  it('measures the lift against the ceiling it is given', () => {
    const now = '2026-06-21T12:00:00Z';
    expect(skyAt({ now, ...DONABATE, liftCeilingDeg: 45 }).lift).toBe(1);
    expect(skyAt({ now, ...DONABATE }).lift).toBeLessThan(1);
  });

  it('carries the day sun times and the moon phase', () => {
    const sky = skyAt({ now: '2024-01-25T17:54:00Z', ...DONABATE });
    expect(sky.moon.name).toBe('full');
    expect(sky.sunTimes.sunrise).toBeLessThan(Date.parse('2024-01-25T12:00:00Z'));
    expect(sky.sunTimes.sunset).toBeGreaterThan(Date.parse('2024-01-25T12:00:00Z'));
  });

  it('throws a RangeError for a date it cannot read', () => {
    expect(() => skyAt({ now: 'yesterday', ...DONABATE })).toThrow(RangeError);
  });
});
