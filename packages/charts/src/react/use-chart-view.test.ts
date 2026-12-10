import { describe, expect, it } from 'vitest';

import { viewActionForKey, wheelZoomFactor, ZOOM_STEP } from './use-chart-view.js';

describe('chart controls', () => {
  it('maps keys to zoom, scroll and reset', () => {
    expect(viewActionForKey('+')).toEqual({ kind: 'zoom', factor: 1 / ZOOM_STEP });
    expect(viewActionForKey('-')).toEqual({ kind: 'zoom', factor: ZOOM_STEP });
    expect(viewActionForKey('ArrowLeft')).toEqual({ kind: 'pan', candles: -5 });
    expect(viewActionForKey('Home')).toEqual({ kind: 'reset' });
    expect(viewActionForKey('a')).toBeNull();
  });

  it('zooms out on a wheel down and in on a wheel up', () => {
    expect(wheelZoomFactor(120)).toBe(ZOOM_STEP);
    expect(wheelZoomFactor(-120)).toBe(1 / ZOOM_STEP);
    expect(wheelZoomFactor(0)).toBe(1);
  });
});
