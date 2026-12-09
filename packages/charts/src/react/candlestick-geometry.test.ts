import { describe, expect, it } from 'vitest';

import type { Candle } from '../core/types.js';
import {
  boundRsiHeight,
  createCandleChartGeometry,
  createPriceAxes,
  fitCandleWidth,
  getTooltipPosition,
  margin,
} from './candlestick-geometry.js';

function candlesAt(times: number[]): Candle[] {
  return times.map((time, i) => ({
    time,
    open: 100 + i,
    high: 104 + i,
    low: 97 + i,
    close: 102 + i,
  }));
}

function geometryFor(data: Candle[], { height = 360, rsi = true } = {}) {
  return createCandleChartGeometry({
    data,
    variant: 'candles',
    bollingerPeriod: undefined,
    bollingerMultiplier: undefined,
    movingAverages: [],
    rsiPeriod: rsi ? 14 : undefined,
    rsiHeight: 96,
    width: 640,
    height,
  });
}

const daily = candlesAt(Array.from({ length: 30 }, (_, i) => i));

describe('boundRsiHeight', () => {
  it('keeps the requested height when the chart has room', () => {
    expect(boundRsiHeight(96, 360)).toBe(96);
  });

  it('caps the pane at half the plot height on a short chart', () => {
    expect(boundRsiHeight(96, 120)).toBe(32);
  });

  it('never goes negative', () => {
    expect(boundRsiHeight(96, 10)).toBe(0);
  });
});

describe('createCandleChartGeometry', () => {
  it('keeps the default 360px layout', () => {
    expect(geometryFor(daily)?.priceBottom).toBe(360 - margin.bottom - 96 - 12);
  });

  it('keeps a positive price pane on a short chart with RSI', () => {
    const geometry = geometryFor(daily, { height: 120 });
    expect(geometry?.priceBottom).toBeGreaterThan(margin.top);
    expect(geometry?.rsi?.bottom).toBeGreaterThan(geometry?.rsi?.top ?? Infinity);
  });

  it('keeps bodies apart when timestamps are unevenly spaced', () => {
    const bodies = geometryFor(candlesAt([0, 1, 2, 10]), { rsi: false })?.bodies ?? [];
    expect(bodies).toHaveLength(4);
    for (let i = 1; i < bodies.length; i++) {
      const previous = bodies[i - 1];
      const current = bodies[i];
      if (!previous || !current) throw new Error('missing body');
      expect(previous.bodyX + previous.bodyWidth).toBeLessThan(current.bodyX);
    }
  });
});

describe('fitCandleWidth', () => {
  it('keeps the slot width for evenly spaced candles', () => {
    expect(fitCandleWidth([10, 20, 30, 40], 40)).toBeCloseTo(7);
  });

  it('narrows to the closest pair of centres', () => {
    expect(fitCandleWidth([0, 10, 20, 100], 400)).toBeCloseTo(7);
  });

  it('falls back to the slot width when every centre is the same', () => {
    expect(fitCandleWidth([5, 5], 20)).toBeCloseTo(7);
  });
});

describe('getTooltipPosition', () => {
  it('sits just right of the candle', () => {
    expect(getTooltipPosition(100, 640)).toEqual({ x: 108, y: margin.top + 20 });
  });

  it('stays inside the right edge', () => {
    expect(getTooltipPosition(600, 640).x).toBe(640 - margin.right - 148);
  });

  it('never starts left of the chart on a narrow width', () => {
    expect(getTooltipPosition(80, 120).x).toBe(0);
  });
});

describe('createPriceAxes', () => {
  it('ends the price grid at the bottom axis without an RSI pane', () => {
    const geometry = geometryFor(daily, { rsi: false });
    if (!geometry) throw new Error('no geometry');
    const axes = createPriceAxes(geometry, 360, { formatTime: String, formatValue: String });
    expect(axes.margin.bottom).toBe(margin.bottom);
    expect(axes.xTicks.length).toBeGreaterThan(0);
    expect(axes.yTicks.length).toBeGreaterThan(0);
  });

  it('ends the price grid above the RSI pane', () => {
    const geometry = geometryFor(daily);
    if (!geometry) throw new Error('no geometry');
    const axes = createPriceAxes(geometry, 360, { formatTime: String, formatValue: String });
    expect(axes.margin.bottom).toBe(margin.bottom + 96 + 12);
  });
});

describe('createPriceAxes ticks', () => {
  it('drops ticks that fall outside the price and time domains', () => {
    const geometry = geometryFor(daily);
    if (!geometry) throw new Error('expected geometry');
    const axes = createPriceAxes(geometry, 360, { formatTime: String, formatValue: String });
    const [low, high] = geometry.yDomain;
    const [start, end] = geometry.xDomain;
    expect(axes.yTicks.length).toBeGreaterThan(0);
    expect(axes.yTicks.every((tick) => tick.value >= low && tick.value <= high)).toBe(true);
    expect(axes.xTicks.every((tick) => tick.value >= start && tick.value <= end)).toBe(true);
  });
});
