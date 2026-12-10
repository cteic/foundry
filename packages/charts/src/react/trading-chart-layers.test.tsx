import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import type { Candle } from '../core/types.js';
import { createTradingGeometry } from './trading-chart-geometry.js';
import {
  TradingAwesome,
  TradingAxes,
  TradingBands,
  TradingCandles,
  TradingGrid,
  TradingRsi,
  TradingVolume,
  type TradingColors,
} from './trading-chart-layers.js';
import { ALL_TRADING_STUDIES, computeTradingStudies } from './trading-chart-studies.js';

const DAY_MS = 86_400_000;

const colors: TradingColors = {
  rising: '#00ff00',
  falling: '#ff0000',
  bandEdge: '#0000ff',
  bandMiddle: '#ffaa00',
  volumeAverage: '#00ffff',
  rsi: '#aa00ff',
};

const candles: Candle[] = Array.from({ length: 100 }, (_, i) => {
  const mid = 100 + 20 * Math.sin(i / 6);
  return {
    time: Date.UTC(2026, 0, 1) + i * DAY_MS,
    open: mid - 1,
    high: mid + 3,
    low: mid - 3,
    close: mid + (i % 3 === 0 ? -2 : 1),
    volume: 1000 + i,
  };
});

function geometry() {
  const result = createTradingGeometry({
    studies: computeTradingStudies(candles, { variant: 'candles', studies: ALL_TRADING_STUDIES }),
    window: { start: 50, end: 100 },
    width: 800,
    height: 560,
    formatValue: (value) => value.toFixed(0),
    formatTime: (ms) => new Date(ms).toISOString().slice(5, 10),
  });
  if (!result) throw new Error('expected geometry');
  return result;
}

function draw(element: React.ReactElement): string {
  return renderToStaticMarkup(<svg>{element}</svg>);
}

function count(markup: string, pattern: RegExp): number {
  return markup.match(pattern)?.length ?? 0;
}

describe('trading chart layers', () => {
  const shape = geometry();

  it('draws a wick and a body in the candle colour for each candle', () => {
    const markup = draw(<TradingCandles geometry={shape} colors={colors} />);
    expect(count(markup, /<rect /g)).toBe(50);
    expect(count(markup, /<line /g)).toBe(50);
    expect(count(markup, /fill="#00ff00"/g) + count(markup, /fill="#ff0000"/g)).toBe(50);
  });

  it('shades the band and draws its middle line in its own colour', () => {
    const markup = draw(<TradingBands geometry={shape} colors={colors} />);
    expect(markup).toMatch(/<path d="M[^"]+Z" fill="#0000ff"/);
    expect(markup).toMatch(/stroke="#ffaa00"/);
  });

  it('draws a volume bar per candle and the volume average', () => {
    const markup = draw(<TradingVolume geometry={shape} colors={colors} />);
    expect(count(markup, /<rect /g)).toBe(50);
    expect(markup).toMatch(/<path d="M[^"]+" fill="none" stroke="#00ffff"/);
  });

  it('colours each awesome bar by its move', () => {
    const markup = draw(<TradingAwesome geometry={shape} colors={colors} />);
    expect(count(markup, /<rect /g)).toBe(50);
    expect(markup).toContain('fill="#00ff00"');
    expect(markup).toContain('fill="#ff0000"');
  });

  it('shades the RSI band between 30 and 70', () => {
    const markup = draw(<TradingRsi geometry={shape} width={800} colors={colors} />);
    const rsi = shape.rsi;
    if (!rsi) throw new Error('expected an RSI pane');
    expect(markup).toContain(`height="${String(rsi.lowerY - rsi.upperY)}"`);
    expect(markup).toMatch(/stroke="#aa00ff"/);
  });

  it('labels the price ticks and the pane levels on the right', () => {
    const markup = draw(<TradingAxes geometry={shape} width={800} height={560} />);
    for (const tick of shape.priceTicks) expect(markup).toContain(`>${tick.label}<`);
    for (const level of ['0', '30', '70']) expect(markup).toContain(`>${level}<`);
    for (const tick of shape.timeTicks) expect(markup).toContain(`>${tick.label}<`);
  });

  it('draws a grid line for each price and time tick', () => {
    const markup = draw(<TradingGrid geometry={shape} width={800} height={560} />);
    expect(count(markup, /<line /g)).toBe(shape.priceTicks.length + shape.timeTicks.length);
  });
});
