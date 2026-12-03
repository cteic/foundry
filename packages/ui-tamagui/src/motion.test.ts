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

it('never eases in: every curve starts fast or is symmetric', () => {
  for (const [x1, y1] of Object.values(easing)) {
    expect(y1 >= x1 || x1 > 0.5).toBe(true);
  }
});

it('keeps press and enter scales subtle', () => {
  expect(pressScale).toBeGreaterThanOrEqual(0.95);
  expect(pressScale).toBeLessThan(1);
  expect(enterScale).toBeGreaterThanOrEqual(0.9);
});
