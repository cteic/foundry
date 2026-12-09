import { describe, expect, it } from 'vitest';

import { indicatorLines } from './candlestick-readings.js';

describe('indicatorLines', () => {
  it('is empty when no indicator is shown', () => {
    expect(indicatorLines({ rsi: null, accelerator: null, dmi: null })).toEqual([]);
  });

  it('lists RSI, then the accelerator, then DMI', () => {
    const lines = indicatorLines({
      rsi: 61.234,
      accelerator: -0.0123456,
      dmi: { plusDi: 30.06, minusDi: 12, adx: 27.55 },
    });
    expect(lines).toEqual(['RSI 61.2', 'AC -0.0123', '+DI 30.1  -DI 12.0', 'ADX 27.6']);
  });

  it('shows a zero accelerator reading as 0', () => {
    expect(indicatorLines({ rsi: null, accelerator: 0, dmi: null })).toEqual(['AC 0']);
  });

  it('shows n/a for a DMI line that is still warming up', () => {
    const lines = indicatorLines({
      rsi: null,
      accelerator: null,
      dmi: { plusDi: 20, minusDi: 10, adx: null },
    });
    expect(lines).toEqual(['+DI 20.0  -DI 10.0', 'ADX n/a']);
  });
});
