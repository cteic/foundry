import { describe, expect, it } from 'vitest';

import type { Candle } from '../core/types.js';
import { createTradingGeometry } from './trading-chart-geometry.js';
import { formatChange, tradingHover, tradingLegend } from './trading-chart-readings.js';
import { ALL_TRADING_STUDIES, computeTradingStudies } from './trading-chart-studies.js';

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

describe('tradingHover', () => {
  const data = waveCandles(120);
  const geometry = required(geometryFor(data));

  it('snaps to the candle under the pointer and reads the price there', () => {
    const target = required(geometry.bodies[10]);
    const hover = required(tradingHover(geometry, { x: target.x, y: geometry.scaleY(110) }, 560));
    expect(hover.index).toBe(50);
    expect(hover.x).toBe(target.x);
    expect(required(hover.price)).toBeCloseTo(110);
  });

  it('reads no price below the price pane', () => {
    const hover = required(tradingHover(geometry, { x: 400, y: 540 }, 560));
    expect(hover.price).toBeNull();
  });

  it('keeps the index inside the window at the edges', () => {
    expect(required(tradingHover(geometry, { x: -50, y: 100 }, 560)).index).toBe(40);
    expect(required(tradingHover(geometry, { x: 5_000, y: 100 }, 560)).index).toBe(99);
  });

  it('reads no price when the price pane has no height', () => {
    const tiny = required(geometryFor(waveCandles(120), { height: 32 }));
    expect(required(tradingHover(tiny, { x: 400, y: 8 }, 32)).price).toBeNull();
  });

  it('is null when the plot has no width for a candle', () => {
    expect(tradingHover({ ...geometry, slotWidth: 0 }, { x: 8, y: 100 }, 560)).toBeNull();
  });

  it('is null without a pointer', () => {
    expect(tradingHover(geometry, null, 560)).toBeNull();
  });
});

describe('tradingLegend', () => {
  const studies = computeTradingStudies(waveCandles(120), {
    variant: 'candles',
    studies: ALL_TRADING_STUDIES,
  });

  it('reads every visible study at the index', () => {
    const legend = tradingLegend(studies, 60, { formatValue: String, formatVolume: String });
    expect(legend.ohlc.map((item) => item.label)).toEqual(['O', 'H', 'L', 'C']);
    expect(legend.bands).toHaveLength(3);
    expect(legend.volume).toBe('1060');
    expect(legend.rsi).toMatch(/^\d+\.\d{2}$/);
    expect(legend.awesome).not.toBe('n/a');
  });

  it('shows n/a while a study is still warming up', () => {
    const legend = tradingLegend(studies, 3, { formatValue: String, formatVolume: String });
    expect(legend.bands).toEqual(['n/a', 'n/a', 'n/a']);
    expect(legend.awesome).toBe('n/a');
  });
});

describe('formatChange', () => {
  it('signs the change and its percentage', () => {
    expect(formatChange(-0.0025, 0.2835, String)).toBe('-0.0025 (-0.88%)');
    expect(formatChange(5, 100, String)).toBe('+5 (+5.00%)');
  });

  it('signs the change once when the base is negative', () => {
    expect(formatChange(1, -10, String)).toBe('+1 (+10.00%)');
    expect(formatChange(-1, -10, String)).toBe('-1 (-10.00%)');
  });

  it('reads zero percent from a zero base', () => {
    expect(formatChange(1, 0, String)).toBe('+1 (+0.00%)');
  });
});
