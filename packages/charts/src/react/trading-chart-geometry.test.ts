import { describe, expect, it } from 'vitest';

import type { Candle } from '../core/types.js';
import {
  createTradingGeometry,
  priceDomain,
  stackTradingPanes,
  tradingMargin,
} from './trading-chart-geometry.js';
import {
  ALL_TRADING_STUDIES,
  computeTradingStudies,
  type TradingStudySelection,
} from './trading-chart-studies.js';

const DAY_MS = 86_400_000;

function waveCandles(count: number, withVolume = true): Candle[] {
  return Array.from({ length: count }, (_, i) => {
    const mid = 100 + 20 * Math.sin(i / 6);
    return {
      time: Date.UTC(2026, 0, 1) + i * DAY_MS,
      open: mid - 1,
      high: mid + 3,
      low: mid - 3,
      close: mid + (i % 3 === 0 ? -2 : 1),
      ...(withVolume ? { volume: 1000 + i } : {}),
    };
  });
}

function geometryFor(
  data: Candle[],
  { studies = ALL_TRADING_STUDIES, start = 40, end = 100, height = 560 } = {}
) {
  return createTradingGeometry({
    studies: computeTradingStudies(data, { variant: 'heikin-ashi', studies }),
    window: { start, end },
    width: 800,
    height,
    formatValue: String,
    formatTime: String,
  });
}

function required<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error('expected a value');
  return value;
}

describe('stackTradingPanes', () => {
  it('stacks each pane under the price with the last one on the bottom margin', () => {
    const { priceBottom, frames } = stackTradingPanes(3, { height: 560, paneHeight: 80 });
    expect(frames).toHaveLength(3);
    expect(required(frames[0]).top).toBeGreaterThan(priceBottom);
    expect(required(frames[2]).bottom).toBeCloseTo(560 - tradingMargin.bottom);
  });

  it('keeps at least half the space left after the gaps for the price', () => {
    const { priceBottom, frames } = stackTradingPanes(3, { height: 200, paneHeight: 80 });
    const plot = 200 - tradingMargin.top - tradingMargin.bottom;
    const gaps = required(frames[0]).top - priceBottom;
    expect(priceBottom - tradingMargin.top).toBeGreaterThanOrEqual((plot - 3 * gaps) / 2 - 1e-9);
  });

  it('gives the price the whole plot with no panes', () => {
    expect(stackTradingPanes(0, { height: 560, paneHeight: 80 })).toEqual({
      priceBottom: 560 - tradingMargin.bottom,
      frames: [],
    });
  });
});

describe('priceDomain', () => {
  it('pads a flat price by a share of the price, not by one', () => {
    const [low, high] = priceDomain([1e-8, 1e-8]);
    expect(low).toBeGreaterThan(0);
    expect(high - low).toBeCloseTo(2 * 1e-8 * 0.06, 20);
  });

  it('pads a moving price by a share of its range', () => {
    expect(priceDomain([100, 200])).toEqual([94, 206]);
  });

  it('pads a flat zero price by one', () => {
    expect(priceDomain([0, 0])).toEqual([-1, 1]);
  });
});

describe('createTradingGeometry', () => {
  const data = waveCandles(120);

  it('draws one body per candle in the window, evenly spaced', () => {
    const geometry = required(geometryFor(data));
    expect(geometry.bodies).toHaveLength(60);
    const [first, second] = geometry.bodies;
    expect(required(second).x - required(first).x).toBeCloseTo(geometry.slotWidth);
  });

  it('draws a volume bar, an awesome bar and an RSI line for the window', () => {
    const geometry = required(geometryFor(data));
    expect(required(geometry.volume).bars).toHaveLength(60);
    expect(required(geometry.volume).averagePath).toMatch(/^M/);
    expect(required(geometry.awesome).bars).toHaveLength(60);
    expect(required(geometry.rsi).path).toMatch(/^M/);
    expect(required(geometry.bands).fill).toMatch(/Z$/);
  });

  it('leaves out the panes that are switched off', () => {
    const studies: TradingStudySelection = {
      bollinger: false,
      volume: false,
      awesome: false,
      rsi: true,
    };
    const geometry = required(geometryFor(data, { studies }));
    expect(geometry.bands).toBeNull();
    expect(geometry.volume).toBeNull();
    expect(geometry.awesome).toBeNull();
    expect(geometry.rsi).not.toBeNull();
  });

  it('keeps the volume average inside its pane when volume collapses', () => {
    const collapsing = data.map((candle, i) => ({ ...candle, volume: i < 90 ? 1000 : 1 }));
    const geometry = required(geometryFor(collapsing, { start: 90, end: 100 }));
    const pane = required(geometry.volume);
    const ys = Array.from(pane.averagePath.matchAll(/[ML][\d.-]+,([\d.-]+)/g), (match) =>
      Number(match[1])
    );
    expect(ys.length).toBeGreaterThan(0);
    expect(ys.every((y) => y >= pane.top && y <= pane.bottom)).toBe(true);
  });

  it('has no volume pane when the candles carry no volume', () => {
    expect(required(geometryFor(waveCandles(120, false))).volume).toBeNull();
  });

  it('fits the price scale to the visible candles only', () => {
    const spiked = data.map((candle, i) => (i === 5 ? { ...candle, high: 10_000 } : candle));
    const [, high] = required(geometryFor(spiked)).priceDomain;
    expect(high).toBeLessThan(200);
  });

  it('keeps every price tick inside the price domain', () => {
    const geometry = required(geometryFor(data));
    const [low, high] = geometry.priceDomain;
    expect(geometry.priceTicks.every((tick) => tick.value >= low && tick.value <= high)).toBe(true);
  });

  it('tags the latest close and colours it by its last move', () => {
    const geometry = required(geometryFor(data));
    const last = required(geometry.lastPrice);
    expect(last.value).toBe(required(data.at(-1)).close);
    expect(last.y).toBeGreaterThanOrEqual(tradingMargin.top);
    expect(last.y).toBeLessThanOrEqual(geometry.priceBottom);
  });

  it('returns nothing for a window with fewer than two candles', () => {
    expect(geometryFor(data, { start: 10, end: 11 })).toBeNull();
  });
});
