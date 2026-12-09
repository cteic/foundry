import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import type { Candle } from '../core/types.js';
import { panView, zoomView } from '../core/viewport.js';
import { createTradingGeometry } from './trading-chart-geometry.js';
import { dragStep } from './trading-chart-interaction.js';
import { resolveTradingColors, resolveTradingFormat } from './trading-chart-options.js';
import { timeTagLayout } from './trading-chart-overlays.js';
import { tradingHover } from './trading-chart-readings.js';
import { ALL_TRADING_STUDIES, computeTradingStudies } from './trading-chart-studies.js';
import { crosshairLabels, TradingChartView } from './trading-chart-view.js';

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

function tagText(markup: string, name: string): string | null {
  return new RegExp(`data-tag="${name}".*?<text[^>]*>([^<]*)</text>`).exec(markup)?.[1] ?? null;
}

function renderView(pointer: { x: number; y: number } | null) {
  const studies = computeTradingStudies(candles, {
    variant: 'heikin-ashi',
    studies: ALL_TRADING_STUDIES,
  });
  const format = resolveTradingFormat({ formatValue: (value) => value.toFixed(1) });
  const geometry = createTradingGeometry({
    studies,
    window: { start: 80, end: 200 },
    width: 900,
    height: 560,
    formatValue: format.formatValue,
    formatTime: format.formatTime,
  });
  if (!geometry) throw new Error('expected geometry');
  const hover = tradingHover(geometry, pointer, 560);
  const markup = renderToStaticMarkup(
    <TradingChartView
      geometry={geometry}
      studies={studies}
      interaction={{ hover, dragging: false, svgHandlers: {} }}
      format={format}
      colors={resolveTradingColors({})}
      title="BTC/USD"
      width={900}
      height={560}
    />
  );
  return { markup, geometry, hover, studies, format };
}

describe('TradingChartView', () => {
  it('shows the latest readings and a last price tag without a pointer', () => {
    const { markup, studies } = renderView(null);
    const lastClose = studies.closes.at(-1) ?? 0;
    expect(markup).toContain('BTC/USD');
    expect(markup).toContain('data-layer="last-price"');
    expect(markup).toContain(lastClose.toFixed(1));
    expect(markup).not.toContain('data-layer="crosshair"');
    expect(markup).toMatch(/RSI 14 <tspan[^>]*>\d+\.\d{2}</);
  });

  it('draws a crosshair with price and time tags under the pointer', () => {
    const { markup, geometry, hover, studies, format } = renderView({ x: 450, y: 100 });
    if (!hover) throw new Error('expected hover');
    const labels = crosshairLabels(hover, { studies, format });
    expect(markup).toContain('data-layer="crosshair"');
    expect(tagText(markup, 'price')).toBe(format.formatValue(hover.price ?? 0));
    expect(tagText(markup, 'time')).toBe(labels.time);
    const lines = /data-layer="crosshair"[^>]*>(.*?)<g data-tag/.exec(markup)?.[1] ?? '';
    const x = String(geometry.scaleX(hover.index));
    expect(lines).toContain(`x1="${x}" x2="${x}"`);
    expect(lines).toContain(`y1="${String(hover.y)}" y2="${String(hover.y)}"`);
    expect(hover.y).toBe(100);
  });

  it('drops the price tag when the pointer is over an indicator pane', () => {
    const { markup, hover } = renderView({ x: 450, y: 540 });
    if (!hover) throw new Error('expected hover');
    expect(markup).toContain('data-layer="crosshair"');
    expect(tagText(markup, 'price')).toBeNull();
    expect(tagText(markup, 'time')).not.toBeNull();
  });
});

describe('timeTagLayout', () => {
  it('centres the tag on the crosshair inside a wide chart', () => {
    expect(timeTagLayout(450, 900)).toEqual({ x: 394, width: 112 });
  });

  it('keeps the tag inside a chart narrower than the tag', () => {
    const tag = timeTagLayout(60, 120);
    expect(tag.x).toBeGreaterThanOrEqual(0);
    expect(tag.x + tag.width).toBeLessThanOrEqual(120);
  });
});

describe('dragStep', () => {
  const view = { count: 100, offset: 20 };

  it('pans by the candles the pointer has moved across', () => {
    const step = dragStep(
      { x: 300, view, actionCount: 2, pointerId: 1 },
      { x: 360, view, actionCount: 2, slotWidth: 6 }
    );
    expect(step).toEqual({ restart: null, candles: -10 });
  });

  it('moves no candles on a chart too narrow to hold one', () => {
    const step = dragStep(
      { x: 300, view, actionCount: 2, pointerId: 1 },
      { x: 300, view, actionCount: 2, slotWidth: 0 }
    );
    expect(step).toEqual({ restart: null, candles: 0 });
  });

  it('keeps moving from the zoomed view when a zoom happens mid-drag', () => {
    const total = 500;
    const drag = { x: 300, view, actionCount: 2, pointerId: 1 };
    const zoomed = zoomView(view, { factor: 0.5, anchor: 0.5, total });
    const first = dragStep(drag, { x: 330, view: zoomed, actionCount: 3, slotWidth: 6 });
    const restarted = first.restart ?? drag;
    const second = dragStep(restarted, { x: 360, view: zoomed, actionCount: 3, slotWidth: 6 });
    expect(panView(restarted.view, second.candles, total)).toEqual({
      count: zoomed.count,
      offset: zoomed.offset + 5,
    });
  });
});
