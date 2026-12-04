import { expect, it } from 'vitest';

import { easing, enterScale, motionDuration, pressScale, transitionFor } from './motion.js';

it('builds a transition that names each property', () => {
  expect(transitionFor(['transform', 'opacity'], 'tooltip')).toBe(
    'transform 125ms cubic-bezier(0.23, 1, 0.32, 1), opacity 125ms cubic-bezier(0.23, 1, 0.32, 1)'
  );
});

it('keeps every duration except the overlay under 300ms', () => {
  const { overlay, ...rest } = motionDuration;

  expect(Math.max(...Object.values(rest))).toBeLessThan(300);
  expect(overlay).toBeLessThanOrEqual(500);
});

it('makes an exit faster than an enter', () => {
  expect(motionDuration.exit).toBeLessThan(motionDuration.enter);
});

it.each(['out', 'drawer'] as const)('keeps %s on or ahead of linear progress', (name) => {
  const [x1, y1, x2, y2] = easing[name];

  // Both control points on or above y = x keep the whole curve above the diagonal.
  expect(y1).toBeGreaterThanOrEqual(x1);
  expect(y2).toBeGreaterThanOrEqual(x2);
});

it('makes inOut fall behind linear progress at first and catch up near the end', () => {
  const [x1, y1, x2, y2] = easing.inOut;

  // The endpoint tangents are determined by the two control points, respectively.
  expect(y1).toBeLessThan(x1);
  expect(y2).toBeGreaterThan(x2);
});

it('keeps press and enter scales subtle', () => {
  expect(pressScale).toBeGreaterThanOrEqual(0.95);
  expect(pressScale).toBeLessThan(1);
  expect(enterScale).toBeGreaterThanOrEqual(0.9);
});
