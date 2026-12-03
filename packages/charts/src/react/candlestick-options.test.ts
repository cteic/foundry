import { describe, expect, it } from 'vitest';

import { chartColors } from '../utils/color.js';
import {
  createViewBox,
  DEFAULT_RSI_HEIGHT,
  resolveAppearance,
  resolveBollinger,
  resolveRsi,
} from './candlestick-options.js';

describe('resolveBollinger', () => {
  it('returns null when disabled', () => {
    expect(resolveBollinger(undefined)).toBeNull();
    expect(resolveBollinger(false)).toBeNull();
  });

  it('uses 20 periods and 2 standard deviations for true', () => {
    expect(resolveBollinger(true)).toEqual({ period: 20, multiplier: 2 });
  });

  it('keeps explicit values and fills the rest with defaults', () => {
    expect(resolveBollinger({ period: 10 })).toEqual({ period: 10, multiplier: 2 });
    expect(resolveBollinger({ period: 10, multiplier: 3 })).toEqual({
      period: 10,
      multiplier: 3,
    });
  });
});

describe('resolveRsi', () => {
  it('returns null when disabled', () => {
    expect(resolveRsi(undefined)).toBeNull();
    expect(resolveRsi(false)).toBeNull();
  });

  it('uses a 14-period pane at the default height for true', () => {
    expect(resolveRsi(true)).toEqual({ period: 14, height: DEFAULT_RSI_HEIGHT });
  });

  it('keeps explicit values', () => {
    expect(resolveRsi({ period: 7, height: 50 })).toEqual({ period: 7, height: 50 });
  });
});

describe('resolveAppearance', () => {
  it('falls back to the chart palette and locale formatters', () => {
    const appearance = resolveAppearance({});
    expect(appearance.risingColor).toBe(chartColors.bid);
    expect(appearance.fallingColor).toBe(chartColors.ask);
    expect(appearance.bandColor).toBe(chartColors.band);
    expect(appearance.formatValue(1234.5)).toBe((1234.5).toLocaleString());
    expect(appearance.formatTime(0)).toBe(new Date(0).toLocaleDateString());
  });

  it('keeps explicit overrides', () => {
    function formatValue(value: number) {
      return `$${String(value)}`;
    }
    const appearance = resolveAppearance({ risingColor: 'lime', formatValue });
    expect(appearance.risingColor).toBe('lime');
    expect(appearance.formatValue(5)).toBe('$5');
  });
});

describe('createViewBox', () => {
  it('spans the chart from the origin', () => {
    expect(createViewBox(640, 360)).toBe('0 0 640 360');
  });
});
