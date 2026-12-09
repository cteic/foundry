import { describe, expect, it } from 'vitest';

import {
  ADX_TREND_LEVEL,
  createDmiPane,
  createOscillatorPane,
  fitPaneGap,
  fitPaneHeights,
  margin,
  PANE_GAP,
  stackPanes,
} from './candlestick-panes.js';

const times = [0, 1, 2, 3];
const scaleX = (value: number) => value * 10;
const frame = { top: 100, bottom: 200 };

describe('fitPaneHeights', () => {
  it('keeps the requested heights when the chart has room', () => {
    expect(fitPaneHeights([96, 96], 600)).toEqual([96, 96]);
  });

  it('shrinks the panes in proportion so the price pane keeps half the plot', () => {
    const height = 360;
    const fitted = fitPaneHeights([100, 300], height);
    const budget = (height - margin.top - margin.bottom - 2 * PANE_GAP) / 2;
    expect(fitted[0]).toBeCloseTo(budget / 4);
    expect(fitted[1]).toBeCloseTo((budget * 3) / 4);
  });

  it('treats a negative height as zero', () => {
    expect(fitPaneHeights([-10], 360)).toEqual([0]);
  });
});

describe('fitPaneGap', () => {
  it('keeps the full gap on a normal chart', () => {
    expect(fitPaneGap(3, 360)).toBe(PANE_GAP);
  });

  it('shrinks the gaps to a quarter of the plot on a short chart', () => {
    // plot 60 - 16 - 28 = 16px, three gaps share 4px
    expect(fitPaneGap(3, 60)).toBeCloseTo(4 / 3);
  });

  it('is zero with no panes', () => {
    expect(fitPaneGap(0, 360)).toBe(0);
  });
});

describe('stackPanes', () => {
  it('keeps the price pane the right way up on a very short chart', () => {
    for (const height of [44, 50, 60, 64, 80]) {
      const { priceBottom, frames } = stackPanes([96, 96, 96], height);
      expect(priceBottom).toBeGreaterThanOrEqual(margin.top);
      expect(frames.at(-1)?.bottom).toBeCloseTo(height - margin.bottom);
    }
  });

  it('gives the price pane at least half the space left after the gaps', () => {
    const height = 360;
    const { priceBottom } = stackPanes([500, 500, 500], height);
    const plot = height - margin.top - margin.bottom;
    expect(priceBottom - margin.top).toBeGreaterThanOrEqual((plot - 3 * PANE_GAP) / 2 - 1e-9);
  });

  it('stacks frames under the price pane with a gap above each', () => {
    const { priceBottom, frames } = stackPanes([50, 70], 600);
    expect(frames).toEqual([
      { top: priceBottom + PANE_GAP, bottom: priceBottom + PANE_GAP + 50 },
      { top: priceBottom + 2 * PANE_GAP + 50, bottom: 600 - margin.bottom },
    ]);
  });

  it('gives the price pane the whole plot when there are no panes', () => {
    expect(stackPanes([], 360)).toEqual({ priceBottom: 360 - margin.bottom, frames: [] });
  });
});

describe('createOscillatorPane', () => {
  it('centres the scale on zero and skips warm-up values', () => {
    const pane = createOscillatorPane([null, 2, -4, 1], { times, scaleX, frame });
    expect(pane.domain).toEqual([-4, 4]);
    expect(pane.zeroY).toBe(150);
    expect(pane.bars.map((bar) => bar.x)).toEqual([10, 20, 30]);
  });

  it('grows a positive bar up from zero and a negative bar down from it', () => {
    const pane = createOscillatorPane([null, 2, -4, 1], { times, scaleX, frame });
    expect(pane.bars[0]).toMatchObject({ y: 125, height: 25 });
    expect(pane.bars[1]).toMatchObject({ y: 150, height: 50 });
  });

  it('marks a bar as rising when it is at or above the bar before it', () => {
    const pane = createOscillatorPane([null, 2, -4, 1], { times, scaleX, frame });
    expect(pane.bars.map((bar) => bar.rising)).toEqual([true, false, true]);
  });

  it('compares the first bar with the value before the visible range', () => {
    const fell = createOscillatorPane([0.25, 0.25], { times, scaleX, frame, previousValue: 2 });
    expect(fell.bars.map((bar) => bar.rising)).toEqual([false, true]);
  });

  it('uses a unit domain when every value is zero', () => {
    expect(createOscillatorPane([0, 0], { times, scaleX, frame }).domain).toEqual([-1, 1]);
  });
});

describe('createDmiPane', () => {
  const result = {
    plusDi: [null, 20, 30, 40],
    minusDi: [null, 10, 12, 8],
    adx: [null, null, 22, 28],
  };

  it('starts at zero with a ceiling of at least 50', () => {
    expect(createDmiPane(result, { times, scaleX, frame }).domain).toEqual([0, 50]);
  });

  it('raises the ceiling to the next ten above the highest line', () => {
    const tall = { ...result, plusDi: [null, 20, 30, 73] };
    expect(createDmiPane(tall, { times, scaleX, frame }).domain).toEqual([0, 80]);
  });

  it('places the trend guide at the ADX trend level', () => {
    const pane = createDmiPane(result, { times, scaleX, frame });
    expect(pane.trendY).toBe(pane.scale(ADX_TREND_LEVEL));
    expect(pane.trendY).toBe(150);
  });

  it('draws a path for each line that has two or more points', () => {
    const pane = createDmiPane(result, { times, scaleX, frame });
    expect(pane.plusDiPath).toMatch(/^M/);
    expect(pane.minusDiPath).toMatch(/^M/);
    expect(pane.adxPath).toMatch(/^M/);
  });
});
