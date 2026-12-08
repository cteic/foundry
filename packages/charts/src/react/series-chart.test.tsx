import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { BITCOIN_ERA_STARTS } from '../core/stock-to-flow.js';
import type { DataPoint } from '../core/types.js';
import { createSeriesChartGeometry, getSeriesHover } from './series-chart-geometry.js';
import { SeriesChart, type ChartSeries } from './series-chart.js';
import { StockToFlowChart } from './stock-to-flow-chart.js';

const actual: DataPoint[] = [
  { x: 0, y: 1 },
  { x: 10, y: 10 },
  { x: 20, y: 100 },
  { x: 30, y: 1000 },
];
const target: DataPoint[] = actual.map((point) => ({ x: point.x, y: point.y * 2 }));
const series: ChartSeries[] = [
  { key: 'actual', label: 'Actual', data: actual, color: '#111111' },
  { key: 'target', label: 'Target', data: target, color: '#222222', dashed: true },
];

function geometryFor(scale: 'linear' | 'log', entries = series) {
  return createSeriesChartGeometry({
    series: entries,
    markers: [
      { x: 10, label: 'Inside' },
      { x: 99, label: 'Outside' },
    ],
    scale,
    width: 640,
    height: 360,
  });
}

function tickLabels(markup: string): string[] {
  return Array.from(markup.matchAll(/<text[^>]*>([^<]*)<\/text>/g), (match) => match[1] ?? '');
}

function pathFor(markup: string, key: string): string {
  return new RegExp(`<path[^>]*data-series="${key}"[^>]*>`).exec(markup)?.[0] ?? '';
}

describe('createSeriesChartGeometry', () => {
  it('spaces powers of ten evenly on a log scale', () => {
    const geometry = geometryFor('log');
    const scaleY = geometry?.scaleY ?? (() => 0);
    expect(scaleY(1) - scaleY(10)).toBeCloseTo(scaleY(100) - scaleY(1000));
    expect(geometry?.logTickValues).toEqual([1, 10, 100, 1000]);
  });

  it('spaces values evenly on a linear scale and computes no log ticks', () => {
    const geometry = geometryFor('linear');
    const scaleY = geometry?.scaleY ?? (() => 0);
    expect(scaleY(0) - scaleY(500)).toBeCloseTo(scaleY(500) - scaleY(1000));
    expect(geometry?.logTickValues).toBeNull();
  });

  it('skips points at or below zero on a log scale', () => {
    const withZero = [{ x: -10, y: 0 }, ...actual];
    const geometry = geometryFor('log', [{ key: 'a', label: 'A', data: withZero }]);
    expect(geometry?.lines[0]?.data).toHaveLength(4);
    expect(geometry?.xDomain).toEqual([0, 30]);
  });

  it('keeps only the markers inside the x domain', () => {
    expect(geometryFor('log')?.markers.map((marker) => marker.label)).toEqual(['Inside']);
  });

  it('returns nothing when no series has two points', () => {
    expect(geometryFor('linear', [{ key: 'a', label: 'A', data: actual.slice(0, 1) }])).toBeNull();
  });
});

describe('getSeriesHover', () => {
  it('reads every series at the point nearest the pointer', () => {
    const geometry = geometryFor('log');
    const hover = getSeriesHover(geometry, geometry?.scaleX(20) ?? 0);
    expect(hover?.time).toBe(20);
    expect(hover?.readings).toEqual([
      { key: 'actual', label: 'Actual', color: '#111111', value: 100 },
      { key: 'target', label: 'Target', color: '#222222', value: 200 },
    ]);
  });

  it('is null without a pointer position', () => {
    expect(getSeriesHover(geometryFor('log'), null)).toBeNull();
  });
});

describe('SeriesChart', () => {
  it('draws a line per series and dashes the ones marked dashed', () => {
    const markup = renderToStaticMarkup(<SeriesChart series={series} />);
    expect(pathFor(markup, 'actual')).toContain('stroke="#111111"');
    expect(pathFor(markup, 'actual')).not.toContain('dasharray');
    expect(pathFor(markup, 'target')).toContain('stroke-dasharray');
  });

  it('labels a log axis at the powers of ten', () => {
    const markup = renderToStaticMarkup(
      <SeriesChart series={series} scale="log" formatValue={(value) => `$${String(value)}`} />
    );
    expect(tickLabels(markup)).toEqual(expect.arrayContaining(['$1', '$10', '$100', '$1000']));
  });

  it('names each series in a legend and labels the drawing for screen readers', () => {
    const markup = renderToStaticMarkup(<SeriesChart series={series} ariaLabel="Plan vs actual" />);
    expect(markup).toMatch(/<tspan[^>]*fill="#111111"[^>]*>Actual<\/tspan>/);
    expect(markup).toMatch(/<tspan[^>]*fill="#222222"[^>]*>Target<\/tspan>/);
    expect(markup).toContain('role="img"');
    expect(markup).toContain('aria-label="Plan vs actual"');
  });

  it('draws nothing when there is too little data', () => {
    expect(renderToStaticMarkup(<SeriesChart series={[]} />)).not.toContain('<svg');
  });
});

describe('StockToFlowChart', () => {
  const DAY_MS = 86_400_000;
  const start = Date.UTC(2015, 0, 1);
  const prices: DataPoint[] = Array.from({ length: 300 }, (_, i) => ({
    x: start + i * 14 * DAY_MS,
    y: 200 * 1.02 ** i,
  }));

  it('draws the price and a dashed model line', () => {
    const markup = renderToStaticMarkup(<StockToFlowChart prices={prices} />);
    expect(markup).toContain('data-series="price"');
    expect(pathFor(markup, 'model')).toContain('stroke-dasharray');
    expect(markup).toContain('Stock-to-flow model');
  });

  it('marks only the halvings inside the price range', () => {
    const markup = renderToStaticMarkup(<StockToFlowChart prices={prices} />);
    // 2015 to mid-2026 covers the 2016, 2020 and 2024 halvings, not 2012
    expect(markup.match(/data-marker="Halving"/g)).toHaveLength(3);
    expect(BITCOIN_ERA_STARTS[1]).toBeLessThan(start);
  });

  it('hides the halving markers when asked', () => {
    const markup = renderToStaticMarkup(<StockToFlowChart prices={prices} showHalvings={false} />);
    expect(markup).not.toContain('data-marker');
  });
});
