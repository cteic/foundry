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

function paneMarkup(markup: string, name: string): string {
  const start = markup.indexOf(`<g data-pane="${name}">`);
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

const fastAccelerator = { fastPeriod: 2, slowPeriod: 4, signalPeriod: 2 };

// Price swings up and down, so momentum both builds and fades.
const waveCandles: Candle[] = candles.map((candle, i) => {
  const mid = 100 + 20 * Math.sin(i / 3);
  return { time: candle.time, open: mid - 1, high: mid + 3, low: mid - 3, close: mid + 1 };
});

describe('CandlestickChart indicator panes', () => {
  it('draws one accelerator bar per value past the warm-up', () => {
    const markup = renderToStaticMarkup(
      <CandlestickChart data={candles} accelerator={fastAccelerator} />
    );
    // 30 candles, warm-up of slow + signal - 2 = 4
    expect(count(paneMarkup(markup, 'accelerator'), /<rect /g)).toBe(26);
  });

  it('colours an accelerator bar by whether it rose or fell from the bar before', () => {
    const pane = paneMarkup(
      renderToStaticMarkup(
        <CandlestickChart
          data={waveCandles}
          accelerator={fastAccelerator}
          risingColor="#00ff00"
          fallingColor="#ff0000"
        />
      ),
      'accelerator'
    );
    expect(count(pane, /fill="#00ff00"/g)).toBeGreaterThan(0);
    expect(count(pane, /fill="#ff0000"/g)).toBeGreaterThan(0);
    expect(count(pane, /fill="#00ff00"/g) + count(pane, /fill="#ff0000"/g)).toBe(26);
  });

  it('draws +DI, -DI and ADX lines in their own colours with a trend guide', () => {
    const pane = paneMarkup(
      renderToStaticMarkup(
        <CandlestickChart
          data={candles}
          dmi={{ period: 5 }}
          plusDiColor="#00ff00"
          minusDiColor="#ff0000"
          adxColor="#0000ff"
        />
      ),
      'dmi'
    );
    expect(pane).toMatch(/<path[^>]*stroke="#00ff00"/);
    expect(pane).toMatch(/<path[^>]*stroke="#ff0000"/);
    expect(pane).toMatch(/<path[^>]*stroke="#0000ff"/);
    expect(pane).toContain('data-level="25"');
    expect(pane).toContain('ADX');
    // Labels sit at the trend level and at 50, clear of the neighbouring panes.
    expect(tickLabels(pane)).toEqual(expect.arrayContaining(['25', '50']));
    expect(tickLabels(pane)).not.toContain('0');
  });

  it('defaults the DI lines to the candle colours', () => {
    const pane = paneMarkup(
      renderToStaticMarkup(
        <CandlestickChart data={candles} dmi risingColor="#00ff00" fallingColor="#ff0000" />
      ),
      'dmi'
    );
    expect(pane).toMatch(/<path[^>]*stroke="#00ff00"/);
    expect(pane).toMatch(/<path[^>]*stroke="#ff0000"/);
  });

  it('draws only the last visibleCount candles with indicators already warmed up', () => {
    const markup = renderToStaticMarkup(
      <CandlestickChart data={waveCandles} visibleCount={10} accelerator={fastAccelerator} />
    );
    const pane = paneMarkup(markup, 'accelerator');
    // 10 candle bodies plus a full pane of 10 bars: the warm-up happened off screen
    expect(count(pane, /<rect /g)).toBe(10);
    expect(count(markup, /<rect /g)).toBe(20);
  });

  it('colours the first visible bar against the bar just off screen', () => {
    // Median prices 10, 11, 20, 30, 41 with periods 1, 2 and 2 give
    // accelerator values null, null, 2, 0.25, 0.25. The first visible 0.25
    // fell from 2, so it takes the falling colour.
    const flat: Candle[] = [10, 11, 20, 30, 41].map((price, i) => ({
      time: Date.UTC(2026, 0, i + 1),
      open: price,
      high: price,
      low: price,
      close: price,
    }));
    const pane = paneMarkup(
      renderToStaticMarkup(
        <CandlestickChart
          data={flat}
          visibleCount={2}
          accelerator={{ fastPeriod: 1, slowPeriod: 2, signalPeriod: 2 }}
          risingColor="#00ff00"
          fallingColor="#ff0000"
        />
      ),
      'accelerator'
    );
    const fills = Array.from(pane.matchAll(/<rect[^>]*fill="([^"]+)"/g), (match) => match[1]);
    expect(fills).toEqual(['#ff0000', '#00ff00']);
  });

  it('draws every candle when visibleCount is larger than the data', () => {
    const markup = renderToStaticMarkup(<CandlestickChart data={candles} visibleCount={500} />);
    expect(count(markup, /<rect /g)).toBe(30);
  });

  it('leaves both panes out unless asked for', () => {
    const markup = renderToStaticMarkup(<CandlestickChart data={candles} />);
    expect(markup).not.toContain('data-pane="accelerator"');
    expect(markup).not.toContain('data-pane="dmi"');
  });
});

describe('CandlestickChartView', () => {
  it('adds the accelerator and DMI readings to the hover tooltip', () => {
    const geometry = createCandleChartGeometry({
      data: candles,
      variant: 'heikin-ashi',
      bollingerPeriod: undefined,
      bollingerMultiplier: undefined,
      movingAverages: [],
      rsiPeriod: undefined,
      rsiHeight: 0,
      acceleratorPeriods: fastAccelerator,
      acceleratorHeight: 96,
      dmiPeriod: 5,
      dmiHeight: 96,
      width: 640,
      height: 520,
    });
    const markup = renderToStaticMarkup(
      <CandlestickChartView
        geometry={geometry}
        hover={getCandleHover(geometry, 10_000)}
        width={640}
        height={520}
        appearance={resolveAppearance({ formatValue: String })}
        onHoverXChange={() => undefined}
      />
    );
    expect(markup).toMatch(/AC -?[\d.]+/);
    expect(markup).toMatch(/\+DI [\d.]+ {2}-DI [\d.]+/);
    expect(markup).toMatch(/ADX [\d.]+/);
  });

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
