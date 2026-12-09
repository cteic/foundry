import { toDate, type DateInput } from '@cteic/utils';

import type { GeoPoint } from './types.ts';

/**
 * Moon phase for the night sky. The phase comes from the mean length of the
 * lunar cycle counted from a known new moon. It can be up to about a day out
 * against the true phase: close enough to paint the moon, not to plan by.
 */

/** The mean time from one new moon to the next, in days. */
export const SYNODIC_MONTH_DAYS = 29.530588853;

/** A new moon at 2000-01-06 18:14 UTC, the usual starting point for this count. */
const REFERENCE_NEW_MOON_MS = Date.UTC(2000, 0, 6, 18, 14);

const DAY_MS = 86_400_000;

/** Phase names in order, each covering an eighth of the cycle centred on its moment. */
export const MOON_PHASE_NAMES = [
  'new',
  'waxing crescent',
  'first quarter',
  'waxing gibbous',
  'full',
  'waning gibbous',
  'last quarter',
  'waning crescent',
] as const;
export type MoonPhaseName = (typeof MOON_PHASE_NAMES)[number];

export type MoonSide = 'left' | 'right';

export interface MoonPhase {
  /** Days since the last new moon, from 0 up to the length of the cycle. */
  ageDays: number;
  /** The lit fraction of the face, 0 at new moon and 1 at full. */
  illumination: number;
  /** True from new moon to full, while the lit part grows. */
  isWaxing: boolean;
  name: MoonPhaseName;
  /** The side of the face that is lit, as seen from the given latitude. */
  litSide: MoonSide;
}

/**
 * The moon's phase at `at`. North of the equator a waxing moon is lit on the
 * right. South of it the picture is mirrored, so pass the viewer's latitude.
 */
export function moonPhase(at: DateInput, location: Pick<GeoPoint, 'latitude'>): MoonPhase {
  const days = (toDate(at).getTime() - REFERENCE_NEW_MOON_MS) / DAY_MS;
  const ageDays = ((days % SYNODIC_MONTH_DAYS) + SYNODIC_MONTH_DAYS) % SYNODIC_MONTH_DAYS;
  const angle = (2 * Math.PI * ageDays) / SYNODIC_MONTH_DAYS;
  const illumination = (1 - Math.cos(angle)) / 2;
  const isWaxing = ageDays < SYNODIC_MONTH_DAYS / 2;
  const eighth = Math.floor((ageDays / SYNODIC_MONTH_DAYS) * 8 + 0.5) % 8;
  const name = MOON_PHASE_NAMES[eighth] ?? 'new';
  const isNorthern = location.latitude >= 0;
  const litSide = isWaxing === isNorthern ? 'right' : 'left';
  return { ageDays, illumination, isWaxing, name, litSide };
}

/** Below this lit fraction the face is drawn dark, and above `1 -` it is drawn full. */
const EDGE = 0.01;

/** The lit part of a moon of radius `r`, as geometry rather than drawing commands. */
export type MoonLitShape =
  | { kind: 'dark' }
  | { kind: 'full' }
  | {
      kind: 'partial';
      litSide: MoonSide;
      /** Half-width of the line between light and shadow, from 0 at a quarter to `r`. */
      terminatorRx: number;
      /** True past a quarter, when the terminator bulges into the dark side. */
      isGibbous: boolean;
    };

export function moonLitShape(r: number, phase: MoonPhase): MoonLitShape {
  if (phase.illumination < EDGE) return { kind: 'dark' };
  if (phase.illumination > 1 - EDGE) return { kind: 'full' };
  return {
    kind: 'partial',
    litSide: phase.litSide,
    terminatorRx: Math.abs(1 - 2 * phase.illumination) * r,
    isGibbous: phase.illumination > 0.5,
  };
}

/** The fraction of the face a shape covers: half the disc plus or minus half an ellipse. */
export function moonLitFraction(shape: MoonLitShape, r: number): number {
  if (shape.kind === 'dark') return 0;
  if (shape.kind === 'full') return 1;
  const half = shape.terminatorRx / r / 2;
  return shape.isGibbous ? 0.5 + half : 0.5 - half;
}

/** A drawn moon: its centre and radius, in the scene's units. */
export interface MoonDisc {
  cx: number;
  cy: number;
  r: number;
}

/**
 * An SVG path for the lit part of a moon of radius `r` centred on (`cx`, `cy`).
 * It follows the outer edge on the lit side, then the line between light and
 * shadow, which is half an ellipse. Empty at new moon. The same string works
 * in a web `<path>` and in react-native-svg.
 */
export function moonLitPath(disc: MoonDisc, phase: MoonPhase): string {
  const { cx, cy, r } = disc;
  const shape = moonLitShape(r, phase);
  if (shape.kind === 'dark') return '';
  const top = `${String(cx)} ${String(cy - r)}`;
  const bottom = `${String(cx)} ${String(cy + r)}`;
  if (shape.kind === 'full') {
    return `M ${top} A ${String(r)} ${String(r)} 0 1 1 ${bottom} A ${String(r)} ${String(r)} 0 1 1 ${top} Z`;
  }
  const isLitOnRight = shape.litSide === 'right';
  const outerSweep = isLitOnRight ? 1 : 0;
  const innerSweep = isLitOnRight === shape.isGibbous ? 1 : 0;
  return `M ${top} A ${String(r)} ${String(r)} 0 0 ${String(outerSweep)} ${bottom} A ${shape.terminatorRx.toFixed(2)} ${String(r)} 0 0 ${String(innerSweep)} ${top} Z`;
}
