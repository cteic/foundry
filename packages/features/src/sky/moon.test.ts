import { describe, expect, it } from 'vitest';

import { DONABATE, SYDNEY } from './fixtures.ts';
import {
  moonLitFraction,
  moonLitPath,
  moonLitShape,
  moonPhase,
  SYNODIC_MONTH_DAYS,
  type MoonPhase,
  type MoonSide,
} from './moon.ts';

describe('moonPhase', () => {
  it('makes the new moon of 11 January 2024 dark', () => {
    const phase = moonPhase('2024-01-11T11:57:00Z', DONABATE);
    expect(phase.name).toBe('new');
    expect(phase.illumination).toBeLessThan(0.01);
  });

  it('makes the full moon of 25 January 2024 fully lit', () => {
    const phase = moonPhase('2024-01-25T17:54:00Z', DONABATE);
    expect(phase.name).toBe('full');
    expect(phase.illumination).toBeGreaterThan(0.99);
  });

  it('lights a waxing moon in Ireland on the right', () => {
    const phase = moonPhase('2024-01-18T03:52:00Z', DONABATE);
    expect(phase).toMatchObject({ name: 'first quarter', isWaxing: true, litSide: 'right' });
  });

  it('lights a waning moon in Ireland on the left', () => {
    const phase = moonPhase('2024-02-02T23:18:00Z', DONABATE);
    expect(phase).toMatchObject({ name: 'last quarter', isWaxing: false, litSide: 'left' });
  });

  it('lights the same moon on the other side south of the equator', () => {
    const phase = moonPhase('2024-01-18T03:52:00Z', SYDNEY);
    expect(phase).toMatchObject({ name: 'first quarter', litSide: 'left' });
  });

  it('keeps the age inside one cycle for dates before the reference new moon', () => {
    const phase = moonPhase('1990-06-01T00:00:00Z', DONABATE);
    expect(phase.ageDays).toBeGreaterThanOrEqual(0);
    expect(phase.ageDays).toBeLessThan(SYNODIC_MONTH_DAYS);
  });
});

function phaseAt(ageDays: number, litSide: MoonSide): MoonPhase {
  const illumination = (1 - Math.cos((2 * Math.PI * ageDays) / SYNODIC_MONTH_DAYS)) / 2;
  return { ageDays, illumination, isWaxing: litSide === 'right', name: 'new', litSide };
}

describe('moonLitShape', () => {
  const R = 20;
  const AGES = [1, 3, 5, 7.4, 9, 11, 13, 16, 18, 20, 22.1, 24, 26, 28.5];

  it.each(AGES)('covers the lit fraction of the face at %s days', (ageDays) => {
    const phase = phaseAt(ageDays, 'right');
    expect(moonLitFraction(moonLitShape(R, phase), R)).toBeCloseTo(phase.illumination, 2);
  });

  it.each(['left', 'right'] as const)('lights the %s side when the phase says so', (side) => {
    expect(moonLitShape(R, phaseAt(5, side))).toMatchObject({ kind: 'partial', litSide: side });
  });

  it('keeps a crescent under half lit and a gibbous moon over half', () => {
    expect(moonLitFraction(moonLitShape(R, phaseAt(3, 'right')), R)).toBeLessThan(0.5);
    expect(moonLitFraction(moonLitShape(R, phaseAt(11, 'right')), R)).toBeGreaterThan(0.5);
  });

  it('makes the line between light and shadow straight at a quarter', () => {
    const shape = moonLitShape(R, phaseAt(SYNODIC_MONTH_DAYS / 4, 'right'));
    expect(shape.kind === 'partial' ? shape.terminatorRx : undefined).toBeCloseTo(0, 6);
  });

  it('draws nothing at new moon and the whole disc at full', () => {
    expect(moonLitShape(R, phaseAt(0, 'right'))).toEqual({ kind: 'dark' });
    expect(moonLitShape(R, phaseAt(SYNODIC_MONTH_DAYS / 2, 'right'))).toEqual({ kind: 'full' });
  });
});

describe('moonLitPath', () => {
  const DISC = { cx: 50, cy: 50, r: 20 };

  it('draws no lit shape at the new moon of 11 January 2024', () => {
    expect(moonLitPath(DISC, moonPhase('2024-01-11T11:57:00Z', DONABATE))).toBe('');
  });

  it('runs between the top and bottom of the disc for a partly lit moon', () => {
    const path = moonLitPath(DISC, phaseAt(5, 'right'));
    expect(path).toContain('50 30');
    expect(path).toContain('50 70');
  });
});
