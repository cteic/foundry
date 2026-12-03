import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import type { Candle } from '../core/types.js';
import { CandlestickChart } from './candlestick-chart.js';

const candles: Candle[] = Array.from({ length: 30 }, (_, i) => ({
  time: Date.UTC(2026, 0, i + 1),
  open: 100 + i,
  high: 104 + i,
  low: 97 + i,
  close: i % 3 === 0 ? 99 + i : 102 + i,
}));

function count(markup: string, pattern: RegExp): number {
  return markup.match(pattern)?.length ?? 0;
}

describe('CandlestickChart', () => {
  it('draws one body per candle', () => {
    const markup = renderToStaticMarkup(<CandlestickChart data={candles} />);
    expect(count(markup, /<rect /g)).toBe(30);
  });

  it('renders an empty placeholder with fewer than two candles', () => {
    const markup = renderToStaticMarkup(<CandlestickChart data={candles.slice(0, 1)} />);
    expect(markup).not.toContain('<svg');
  });

  it('draws Heikin Ashi bodies that differ from the raw candles', () => {
    const raw = renderToStaticMarkup(<CandlestickChart data={candles} />);
    const ha = renderToStaticMarkup(<CandlestickChart data={candles} variant="heikin-ashi" />);
    expect(count(ha, /<rect /g)).toBe(30);
    expect(ha).not.toBe(raw);
  });

  it('adds a filled band and three band lines for Bollinger Bands', () => {
    const plain = renderToStaticMarkup(<CandlestickChart data={candles} />);
    const withBands = renderToStaticMarkup(<CandlestickChart data={candles} bollinger />);
    expect(count(withBands, /<path /g) - count(plain, /<path /g)).toBe(4);
    expect(withBands).toMatch(/fill-opacity="0.08"/);
  });

  it('draws a line per moving average and an RSI pane with 0 to 100 ticks', () => {
    const plain = renderToStaticMarkup(<CandlestickChart data={candles} />);
    const markup = renderToStaticMarkup(
      <CandlestickChart
        data={candles}
        movingAverages={[
          { kind: 'sma', period: 5 },
          { kind: 'ema', period: 10 },
        ]}
        rsi
      />
    );
    expect(count(markup, /<path /g) - count(plain, /<path /g)).toBe(3);
    expect(markup).toContain('>100<');
  });
});
