import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { BITCOIN_ERA_STARTS, bitcoinSupply } from '../core/stock-to-flow.js';
import type { DataPoint } from '../core/types.js';
import {
  createSeriesAxes,
  createSeriesChartGeometry,
  getSeriesHover,
  layoutSeriesTooltip,
} from './series-chart-geometry.js';
import { SeriesChart, type ChartSeries } from './series-chart.js';
import { StockToFlowChart, stockToFlowSeries } from './stock-to-flow-chart.js';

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

/** The `d` attribute of a series line: a move then at least one line segment. */
function drawnPath(markup: string, key: string): string {
  return /\sd="([^"]*)"/.exec(pathFor(markup, key))?.[1] ?? '';
}

const DRAWN = /^M[\d.-]+,[\d.-]+(L[\d.-]+,[\d.-]+)+$/;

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

describe('createSeriesAxes', () => {
  const format = { formatTime: String, formatValue: String };

  it('keeps every tick inside its domain', () => {
    const geometry = createSeriesChartGeometry({
      series: [
        {
          key: 'a',
          label: 'A',
          data: [
            { x: 1, y: 3 },
            { x: 9, y: 97 },
          ],
        },
      ],
      markers: [],
      scale: 'linear',
      width: 640,
      height: 360,
    });
    if (!geometry) throw new Error('expected geometry');
    const { xTicks, yTicks } = createSeriesAxes(geometry, format);
    expect(xTicks.length).toBeGreaterThan(0);
    expect(xTicks.every((tick) => tick.value >= 1 && tick.value <= 9)).toBe(true);
    const [low, high] = geometry.yDomain;
    expect(yTicks.every((tick) => tick.value >= low && tick.value <= high)).toBe(true);
  });

  it('labels a log axis too narrow for a power of ten', () => {
    const geometry = geometryFor('log', [
      {
        key: 'a',
        label: 'A',
        data: [
          { x: 0, y: 3 },
          { x: 1, y: 4 },
        ],
      },
    ]);
    if (!geometry) throw new Error('expected geometry');
    const labels = createSeriesAxes(geometry, format).yTicks.map((tick) => tick.label);
    expect(labels.length).toBeGreaterThan(0);
    expect(labels.every((label) => /^\d+(\.\d+)?$/.test(label))).toBe(true);
  });
});

describe('layoutSeriesTooltip', () => {
  const format = { formatTime: (ms: number) => `t${String(ms)}`, formatValue: String };
  const hover = {
    x: 600,
    y: 50,
    time: 20,
    readings: [
      { key: 'a', label: 'A', color: '#111111', value: 100 },
      { key: 'b', label: 'B', color: '#222222', value: null },
    ],
  };

  it('writes one line per reading and n/a for a missing value', () => {
    const tooltip = layoutSeriesTooltip(hover, { width: 640, ...format });
    expect(tooltip.time).toBe('t20');
    expect(tooltip.lines.map((line) => line.text)).toEqual(['A 100', 'B n/a']);
  });

  it('grows with the number of readings', () => {
    const one = layoutSeriesTooltip(
      { ...hover, readings: hover.readings.slice(0, 1) },
      {
        width: 640,
        ...format,
      }
    );
    const two = layoutSeriesTooltip(hover, { width: 640, ...format });
    expect(two.height).toBeGreaterThan(one.height);
  });

  it('stays inside the plot on the right and never starts left of the chart', () => {
    expect(layoutSeriesTooltip(hover, { width: 640, ...format }).x).toBeLessThan(600);
    expect(layoutSeriesTooltip(hover, { width: 120, ...format }).x).toBe(0);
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
    expect(drawnPath(markup, 'actual')).toMatch(DRAWN);
    expect(drawnPath(markup, 'target')).toMatch(DRAWN);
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

  it('labels a log axis too narrow for a power of ten', () => {
    const narrow: ChartSeries[] = [
      {
        key: 'a',
        label: 'A',
        data: [
          { x: 0, y: 3 },
          { x: 1, y: 4 },
        ],
      },
    ];
    const markup = renderToStaticMarkup(
      <SeriesChart series={narrow} scale="log" formatValue={(value) => `$${String(value)}`} />
    );
    const valueLabels = tickLabels(markup).filter((label) => label.startsWith('$'));
    expect(valueLabels.length).toBeGreaterThan(0);
    expect(valueLabels.every((label) => /^\$\d+(\.\d+)?$/.test(label))).toBe(true);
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
    expect(drawnPath(markup, 'price')).toMatch(DRAWN);
    expect(drawnPath(markup, 'model')).toMatch(DRAWN);
    expect(pathFor(markup, 'model')).toContain('stroke-dasharray');
    expect(markup).toContain('Stock-to-flow model');
  });

  it('marks only the halvings inside the price range', () => {
    const markup = renderToStaticMarkup(<StockToFlowChart prices={prices} />);
    // 2015 to mid-2026 covers the 2016, 2020 and 2024 halvings, not 2012
    expect(markup.match(/data-marker="Halving"/g)).toHaveLength(3);
    expect(BITCOIN_ERA_STARTS[1]).toBeLessThan(start);
  });

  it('builds the model at the same timestamps as the price', () => {
    const [price, model] = stockToFlowSeries(prices, {
      model: { intercept: 0, slope: 0 },
      priceColor: '#111111',
      modelColor: '#222222',
    });
    expect(price?.color).toBe('#111111');
    expect(model?.color).toBe('#222222');
    expect(model?.dashed).toBe(true);
    expect(model?.data.map((point) => point.x)).toEqual(prices.map((point) => point.x));
    for (const point of model?.data ?? []) {
      expect(point.y).toBeCloseTo(1 / bitcoinSupply(point.x));
    }
  });

  it('hides the halving markers when asked', () => {
    const markup = renderToStaticMarkup(<StockToFlowChart prices={prices} showHalvings={false} />);
    expect(markup).not.toContain('data-marker');
  });
});
