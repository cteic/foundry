/**
 * Motion tokens, as plain data. Components animate only transform and opacity, name the property
 * they animate, and never ease in. Colours change at once, so text never sits on a half-changed
 * background.
 */

export type CubicBezier = readonly [number, number, number, number];

export type EasingName = 'out' | 'inOut' | 'drawer';

/** `out` for enter, exit and press. `inOut` for movement on screen. `drawer` for sheets. */
export const easing: Readonly<Record<EasingName, CubicBezier>> = {
  out: [0.23, 1, 0.32, 1],
  inOut: [0.77, 0, 0.175, 1],
  drawer: [0.32, 0.72, 0, 1],
};

export type MotionDurationName = 'press' | 'tooltip' | 'menu' | 'exit' | 'enter' | 'overlay';

/** Milliseconds. Everything except `overlay` stays under 300 so the UI never feels slow. */
export const motionDuration: Readonly<Record<MotionDurationName, number>> = {
  press: 160,
  tooltip: 125,
  menu: 200,
  exit: 200,
  enter: 250,
  overlay: 400,
};

/** How far a control shrinks while pressed. */
export const pressScale = 0.97;

/** The scale an element enters from. Nothing enters from scale 0. */
export const enterScale = 0.95;

export function cubicBezier(name: EasingName): string {
  return `cubic-bezier(${easing[name].join(', ')})`;
}

/**
 * Builds a transition for named properties only, such as `transform 160ms cubic-bezier(...)`.
 * It takes no `all`, so a colour can never ride along by accident.
 */
export function transitionFor(
  properties: readonly ('transform' | 'opacity')[],
  duration: MotionDurationName,
  ease: EasingName = 'out'
): string {
  return properties
    .map((property) => `${property} ${String(motionDuration[duration])}ms ${cubicBezier(ease)}`)
    .join(', ');
}
