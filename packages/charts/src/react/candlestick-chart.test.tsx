import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import type { Candle } from '../core/types.js';
import { CandlestickChartView } from './candlestick-chart-view.js';
import { CandlestickChart } from './candlestick-chart.js';
import { createCandleChartGeometry, getCandleHover } from './candlestick-geometry.js';
import { resolveAppearance } from './candlestick-options.js';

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

function rsiPaneMarkup(markup: string): string {
  const start = markup.indexOf('<g data-pane="rsi">');
  if (start === -1) return '';
  const tags = /<g[ >]|<\/g>/g;
  tags.lastIndex = start;
  let depth = 0;
  for (let match = tags.exec(markup); match; match = tags.exec(markup)) {
    depth += match[0] === '</g>' ? -1 : 1;
    if (depth === 0) return markup.slice(start, tags.lastIndex);
  }
  return '';
}

function tickLabels(markup: string): string[] {
  return Array.from(markup.matchAll(/<text[^>]*>([^<]*)<\/text>/g), (match) => match[1] ?? '');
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
    const rsiLabels = tickLabels(rsiPaneMarkup(markup));
    expect(rsiLabels).toContain('0');
    expect(rsiLabels).toContain('100');
  });

  it('keeps the price pane inside a short chart with an RSI pane', () => {
    const markup = renderToStaticMarkup(<CandlestickChart data={candles} rsi height={120} />);
    const bodyYs = Array.from(markup.matchAll(/<rect[^>]* y="([^"]+)"/g), (match) =>
      Number(match[1])
    );
    expect(bodyYs).toHaveLength(30);
    expect(bodyYs.every((y) => y >= 0 && y <= 120)).toBe(true);
  });
});

describe('CandlestickChartView', () => {
  it('renders the hovered candle and its RSI without a container', () => {
    const geometry = createCandleChartGeometry({
      data: candles,
      variant: 'candles',
      bollingerPeriod: undefined,
      bollingerMultiplier: undefined,
      movingAverages: [],
      rsiPeriod: 14,
      rsiHeight: 96,
      width: 640,
      height: 360,
    });
    const hover = getCandleHover(geometry, 10_000);
    const markup = renderToStaticMarkup(
      <CandlestickChartView
        geometry={geometry}
        hover={hover}
        width={640}
        height={360}
        appearance={resolveAppearance({ formatValue: String })}
        onHoverXChange={() => undefined}
      />
    );
    const last = candles.at(-1);
    expect(markup).toContain(`C ${String(last?.close)}`);
    expect(markup).toContain('RSI ');
  });

  it('renders nothing without geometry', () => {
    const markup = renderToStaticMarkup(
      <CandlestickChartView
        geometry={null}
        hover={null}
        width={640}
        height={360}
        appearance={resolveAppearance({})}
        onHoverXChange={() => undefined}
      />
    );
    expect(markup).toBe('');
  });
});
