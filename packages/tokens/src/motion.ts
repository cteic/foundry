/**
 * Motion tokens. Animate only transform and opacity, name the property, and never ease in.
 * Colours change at once, so text never sits on a half-changed background.
 */

export type CubicBezier = readonly [x1: number, y1: number, x2: number, y2: number];

/** `out` for enter, exit and press. `inOut` for movement on screen. `drawer` for sheets. */
export const easing = {
  out: [0.23, 1, 0.32, 1],
  inOut: [0.77, 0, 0.175, 1],
  drawer: [0.32, 0.72, 0, 1],
} as const satisfies Record<string, CubicBezier>;

/** Milliseconds. Everything except `overlay` stays under 300 so the UI never feels slow. */
export const duration = {
  tooltip: 125,
  press: 160,
  menu: 200,
  exit: 200,
  enter: 250,
  overlay: 400,
} as const;

/** How far a control shrinks while pressed. */
export const pressScale = 0.97;

/** The scale an element enters from. Nothing enters from scale 0. */
export const enterScale = 0.95;

export type EasingName = keyof typeof easing;
export type DurationName = keyof typeof duration;
