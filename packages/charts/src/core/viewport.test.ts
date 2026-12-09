import { describe, expect, it } from 'vitest';

import { fitView, MIN_VISIBLE_CANDLES, panView, viewWindow, zoomView } from './viewport.js';

describe('fitView', () => {
  it('keeps a view that fits', () => {
    expect(fitView({ count: 120, offset: 30 }, 500)).toEqual({ count: 120, offset: 30 });
  });

  it('shows every candle when asked for more than exist', () => {
    expect(fitView({ count: 900, offset: 0 }, 300)).toEqual({ count: 300, offset: 0 });
  });

  it('never shows fewer than the minimum, or more than exist', () => {
    expect(fitView({ count: 2, offset: 0 }, 300).count).toBe(MIN_VISIBLE_CANDLES);
    expect(fitView({ count: 2, offset: 0 }, 4).count).toBe(4);
  });

  it('cannot scroll past the first or the latest candle', () => {
    expect(fitView({ count: 100, offset: 900 }, 300)).toEqual({ count: 100, offset: 200 });
    expect(fitView({ count: 100, offset: -5 }, 300)).toEqual({ count: 100, offset: 0 });
  });

  it('is empty with no candles', () => {
    expect(fitView({ count: 100, offset: 0 }, 0)).toEqual({ count: 0, offset: 0 });
  });
});

describe('viewWindow', () => {
  it('ends at the latest candle when the offset is zero', () => {
    expect(viewWindow({ count: 120, offset: 0 }, 500)).toEqual({ start: 380, end: 500 });
  });

  it('follows new candles while it sits at the latest one', () => {
    const view = { count: 120, offset: 0 };
    expect(viewWindow(view, 501)).toEqual({ start: 381, end: 501 });
  });

  it('ends earlier by the offset', () => {
    expect(viewWindow({ count: 100, offset: 50 }, 500)).toEqual({ start: 350, end: 450 });
  });
});

describe('zoomView', () => {
  it('shows fewer candles when zooming in and more when zooming out', () => {
    const view = { count: 100, offset: 0 };
    expect(zoomView(view, { factor: 0.5, anchor: 1, total: 500 }).count).toBe(50);
    expect(zoomView(view, { factor: 2, anchor: 1, total: 500 }).count).toBe(200);
  });

  it('keeps the candle under the pointer in place', () => {
    const view = { count: 100, offset: 100 };
    const zoomed = zoomView(view, { factor: 0.5, anchor: 0.5, total: 500 });
    const before = viewWindow(view, 500);
    const after = viewWindow(zoomed, 500);
    expect((before.start + before.end) / 2).toBe((after.start + after.end) / 2);
  });

  it('stays at the latest candle when zooming at the right edge', () => {
    expect(zoomView({ count: 100, offset: 0 }, { factor: 2, anchor: 1, total: 500 })).toEqual({
      count: 200,
      offset: 0,
    });
  });

  it('stops at the minimum and at every candle', () => {
    const view = { count: 20, offset: 0 };
    expect(zoomView(view, { factor: 0.1, anchor: 1, total: 500 }).count).toBe(MIN_VISIBLE_CANDLES);
    expect(zoomView(view, { factor: 100, anchor: 1, total: 500 }).count).toBe(500);
  });
});

describe('panView', () => {
  it('moves back in time for a negative shift and forward for a positive one', () => {
    expect(panView({ count: 100, offset: 0 }, -30, 500)).toEqual({ count: 100, offset: 30 });
    expect(panView({ count: 100, offset: 30 }, 10, 500)).toEqual({ count: 100, offset: 20 });
  });

  it('moves from the view on screen when the data has shrunk under it', () => {
    expect(panView({ count: 120, offset: 80 }, 5, 150)).toEqual({ count: 120, offset: 25 });
  });

  it('stops at both ends of the data', () => {
    expect(panView({ count: 100, offset: 0 }, 50, 500).offset).toBe(0);
    expect(panView({ count: 100, offset: 0 }, -900, 500).offset).toBe(400);
  });
});
