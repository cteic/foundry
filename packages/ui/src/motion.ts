/**
 * Motion helpers over the motion tokens in `@cteic/tokens`. Components animate only transform and
 * opacity, name the property they animate, and never ease in. Colours change at once, so text
 * never sits on a half-changed background.
 */
import {
  duration,
  easing,
  enterScale,
  pressScale,
  type CubicBezier,
  type DurationName,
  type EasingName,
} from '@cteic/tokens';

export { easing, enterScale, pressScale, type CubicBezier, type EasingName };

export type MotionDurationName = DurationName;

/** Milliseconds. Everything except `overlay` stays under 300 so the UI never feels slow. */
export const motionDuration: Readonly<Record<MotionDurationName, number>> = duration;

export function cubicBezier(name: EasingName): string {
  return `cubic-bezier(${easing[name].join(', ')})`;
}

/**
 * Builds a transition for named properties only, such as `transform 160ms cubic-bezier(...)`.
 * It takes no `all`, so a colour can never ride along by accident.
 */
export function transitionFor(
  properties: readonly ('transform' | 'opacity')[],
  durationName: MotionDurationName,
  ease: EasingName = 'out'
): string {
  return properties
    .map((property) => `${property} ${String(motionDuration[durationName])}ms ${cubicBezier(ease)}`)
    .join(', ');
}
