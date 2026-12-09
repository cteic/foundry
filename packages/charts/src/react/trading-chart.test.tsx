import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import type { Candle } from '../core/types.js';
import { wheelAnchor } from './trading-chart-interaction.js';
import { ALL_TRADING_STUDIES } from './trading-chart-studies.js';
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
    const indexOf = (ms: number) => Math.round((ms - Date.UTC(2026, 0, 1)) / DAY_MS);
    const markup = renderToStaticMarkup(
      <TradingChart data={candles} title="BTC/USD" formatTime={(ms) => `d${String(indexOf(ms))}`} />
    );
    const candleLayer = /<g data-layer="candles">(.*?)<\/g><g data-pane/.exec(markup)?.[1] ?? '';
    expect(count(candleLayer, /<rect /g)).toBe(120);
    const tickDays = Array.from(markup.matchAll(/>d(\d+)</g), (match) => Number(match[1]));
    expect(tickDays.length).toBeGreaterThan(0);
    expect(tickDays.every((day) => day >= 80 && day < 200)).toBe(true);
    expect(markup).toMatch(/data-layer="bollinger"><path d="M[^"]+Z"/);
    const volume = /<g data-pane="volume">(.*?)<\/g>/.exec(markup)?.[1] ?? '';
    expect(count(volume, /<rect /g)).toBe(120);
    expect(markup).toMatch(/data-pane="awesome"><rect /);
    expect(markup).toMatch(/data-pane="rsi">.*?<path d="M[^"]+L/);
  });

  it('keeps its default studies when a consumer tries to change the exported preset', () => {
    expect(Reflect.set(ALL_TRADING_STUDIES, 'volume', false)).toBe(false);
    expect(ALL_TRADING_STUDIES.volume).toBe(true);
    const markup = renderToStaticMarkup(<TradingChart data={candles} />);
    expect(markup).toContain('data-pane="volume"');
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
    expect(markup).toMatch(/^<div role="group" tabindex="0" aria-label="Price chart\. /);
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
