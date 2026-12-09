import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import type { Candle } from '../core/types.js';
import { wheelAnchor } from './trading-chart-interaction.js';
import { TradingChart } from './trading-chart.js';

const DAY_MS = 86_400_000;

const candles: Candle[] = Array.from({ length: 200 }, (_, i) => {
  const mid = 60_000 + 4_000 * Math.sin(i / 9);
  return {
    time: Date.UTC(2026, 0, 1) + i * DAY_MS,
    open: mid - 150,
    high: mid + 400,
    low: mid - 400,
    close: mid + (i % 4 === 0 ? -200 : 150),
    volume: 10 + (i % 7),
  };
});

function count(markup: string, pattern: RegExp): number {
  return markup.match(pattern)?.length ?? 0;
}

describe('TradingChart', () => {
  it('draws the latest 120 candles with every preset study', () => {
    const markup = renderToStaticMarkup(<TradingChart data={candles} title="BTC/USD" />);
    expect(markup).toContain('data-layer="bollinger"');
    for (const pane of ['volume', 'awesome', 'rsi']) {
      expect(markup).toContain(`data-pane="${pane}"`);
    }
    const candleLayer = /<g data-layer="candles">(.*?)<\/g><g data-pane/.exec(markup)?.[1] ?? '';
    expect(count(candleLayer, /<rect /g)).toBe(120);
  });

  it('leaves out the studies that are switched off', () => {
    const markup = renderToStaticMarkup(
      <TradingChart data={candles} studies={{ volume: false, awesome: false }} />
    );
    expect(markup).not.toContain('data-pane="volume"');
    expect(markup).not.toContain('data-pane="awesome"');
    expect(markup).toContain('data-pane="rsi"');
  });

  it('offers zoom in, zoom out and back to latest buttons', () => {
    const markup = renderToStaticMarkup(<TradingChart data={candles} />);
    for (const label of ['Zoom in', 'Zoom out', 'Back to latest']) {
      expect(markup).toContain(`aria-label="${label}"`);
    }
  });

  it('draws nothing but the controls with fewer than two candles', () => {
    expect(renderToStaticMarkup(<TradingChart data={candles.slice(0, 1)} />)).not.toContain('<svg');
  });
});

describe('wheelAnchor', () => {
  it('anchors a wheel zoom at the pointer within the plot', () => {
    const rect = { left: 100, width: 880 };
    expect(wheelAnchor(108, rect)).toBe(0);
    expect(wheelAnchor(908, rect)).toBe(1);
    expect(wheelAnchor(508, rect)).toBe(0.5);
  });
});
