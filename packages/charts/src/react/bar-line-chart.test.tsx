import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import type { DailyCount } from '../core/daily-counts.js';
import {
  createBarLineGeometry,
  describeBar,
  describeSummary,
  type BarLineGeometry,
  type BarLineGeometryOptions,
  type BarLineWords,
} from './bar-line-chart-geometry.js';
import { BarLineChart, BarLineChartView } from './bar-line-chart.js';

/** Deploys a day over two weeks from Monday 3 March 2025. The 6th and 9th have none. */
const deploys: DailyCount[] = [
  { date: '2025-03-03', count: 4 },
  { date: '2025-03-04', count: 6 },
  { date: '2025-03-05', count: 2 },
  { date: '2025-03-07', count: 9 },
  { date: '2025-03-08', count: 0 },
  { date: '2025-03-10', count: 7 },
  { date: '2025-03-11', count: 3 },
  { date: '2025-03-12', count: 5 },
  { date: '2025-03-13', count: 1 },
  { date: '2025-03-14', count: 8 },
  { date: '2025-03-15', count: 0 },
  { date: '2025-03-16', count: 0 },
];

const words: BarLineWords = {
  formatValue: (value) => value.toLocaleString('en-US'),
  formatDate: (date) => date,
  lineLabel: '7-day average',
};

function geometryOf(options: Partial<BarLineGeometryOptions> = {}): BarLineGeometry {
  const geometry = createBarLineGeometry({
    data: deploys,
    bucket: 'day',
    windowDays: 7,
    width: 640,
    height: 320,
    ...options,
  });
  if (geometry === null) {
    throw new Error('expected a geometry');
  }
  return geometry;
}

function renderChart(props: Partial<Parameters<typeof BarLineChart>[0]> = {}): string {
  return renderToStaticMarkup(<BarLineChart data={deploys} ariaLabel="Deploys a day" {...props} />);
}

function renderView(selected: string | null): string {
  return renderToStaticMarkup(
    <BarLineChartView
      geometry={geometryOf()}
      active={null}
      selected={selected}
      width={640}
      height={320}
      ariaLabel="Deploys a day"
      barLabel="Deploys"
      barColor="#111111"
      lineColor="#222222"
      target={undefined}
      words={words}
      onHover={() => undefined}
      onFocus={() => undefined}
      onChoose={() => undefined}
    />
  );
}

function barTag(markup: string, start: string): string {
  return new RegExp(`<g data-bar="${start}"[^>]*>`).exec(markup)?.[0] ?? '';
}

function count(markup: string, pattern: RegExp): number {
  return Array.from(markup.matchAll(pattern)).length;
}

describe('createBarLineGeometry', () => {
  it('starts the axis at zero and puts bars and line on it', () => {
    const geometry = geometryOf();

    expect(geometry.yTicks[0]).toEqual({ value: 0, position: geometry.baseline });
    expect(geometry.yTicks.at(-1)?.value).toBe(10);
    for (const bar of geometry.bars) {
      expect(bar.y + bar.height).toBeCloseTo(geometry.baseline, 1);
    }
  });

  it('draws a bar for every calendar day, with no height on a day left out', () => {
    const geometry = geometryOf();

    expect(geometry.bars).toHaveLength(14);
    expect(geometry.bars.find((bar) => bar.start === '2025-03-06')?.height).toBe(0);
  });

  it('gives a bar twice the count twice the height', () => {
    const { bars } = geometryOf();
    const two = bars.find((bar) => bar.start === '2025-03-05');
    const four = bars.find((bar) => bar.start === '2025-03-03');

    expect((four?.height ?? 0) / (two?.height ?? 1)).toBeCloseTo(2, 1);
  });

  it('changes the bars and not the line when the bucket changes', () => {
    const daily = geometryOf();
    const weekly = geometryOf({ bucket: 'week', target: { value: 40, label: 'Goal' } });
    const flat = geometryOf({ target: { value: 40, label: 'Goal' } });

    expect(weekly.bars.map((bar) => bar.count)).toEqual([21, 24]);
    expect(weekly.bars[0]).toMatchObject({ start: '2025-03-03', end: '2025-03-09' });
    expect(weekly.linePath).toBe(flat.linePath);
    expect(weekly.summary).toEqual(daily.summary);
  });

  it('draws the first days of the mean apart from the days with a full window', () => {
    const geometry = geometryOf();

    expect(count(geometry.partialLinePath, /[ML]/g)).toBe(7);
    expect(count(geometry.linePath, /[ML]/g)).toBe(8);
  });

  it('uses counts from before the first day drawn, so the mean starts with a full window', () => {
    const geometry = geometryOf({ from: '2025-03-09' });

    expect(geometry.bars[0]?.mean).toEqual({
      date: '2025-03-09',
      mean: 3,
      observedDays: 7,
      isPartial: false,
    });
    expect(geometry.partialLinePath).toBe('');
    expect(geometry.summary.days).toBe(8);
  });

  it('makes room for a target above every bar', () => {
    const geometry = geometryOf({ target: { value: 18, label: 'Goal' } });

    expect(geometry.yTicks.at(-1)?.value).toBe(20);
    expect(geometry.targetY).toBeGreaterThan(geometry.yTicks.at(-1)?.position ?? 0);
  });

  it('draws an axis and a summary for a series of zeros', () => {
    const geometry = geometryOf({ data: [], from: '2025-03-01', to: '2025-03-05' });

    expect(geometry.yTicks.at(-1)?.value).toBeGreaterThan(0);
    expect(describeSummary(geometry.summary, words)).toBe(
      'Total 0. No peak. Mean 0.0 a day. 0 active of 5 days.'
    );
  });

  it('gives no bar a negative size in a container smaller than its margins', () => {
    const geometry = geometryOf({ width: 30, height: 20 });

    for (const bar of geometry.bars) {
      expect(bar.slotWidth).toBeGreaterThanOrEqual(0);
      expect(bar.width).toBeGreaterThanOrEqual(0);
      expect(bar.height).toBeGreaterThanOrEqual(0);
    }
  });

  it('leaves out a target that is negative or not a number', () => {
    expect(geometryOf({ target: { value: Number.NaN, label: 'Goal' } }).targetY).toBeNull();
    expect(geometryOf({ target: { value: -4, label: 'Goal' } }).targetY).toBeNull();
  });

  it('is null when the counts are too large to add up', () => {
    const data = [
      { date: '2025-03-03', count: 1e308 },
      { date: '2025-03-03', count: 1e308 },
    ];

    expect(
      createBarLineGeometry({ data, bucket: 'day', windowDays: 7, width: 640, height: 320 })
    ).toBeNull();
  });

  it('is null with no days to draw', () => {
    expect(
      createBarLineGeometry({ data: [], bucket: 'day', windowDays: 7, width: 640, height: 320 })
    ).toBeNull();
  });

  it('describes a bar and the series in words', () => {
    const geometry = geometryOf();
    const [first] = geometry.bars;
    if (first === undefined) {
      throw new Error('expected a bar');
    }

    expect(describeBar(first, words)).toBe('2025-03-03: 4. 7-day average: 4.0 over 1 days.');
    expect(describeSummary(geometry.summary, words)).toBe(
      'Total 45. Peak 9 on 2025-03-07. Mean 3.2 a day. 9 active of 14 days.'
    );
  });
});

describe('BarLineChart', () => {
  it('names the chart and makes every bar a button, with one in the Tab order', () => {
    const markup = renderChart();

    expect(markup).toContain('role="group" aria-label="Deploys a day"');
    expect(count(markup, /role="button"/g)).toBe(14);
    expect(count(markup, /tabindex="0"/g)).toBe(1);
    expect(count(markup, /tabindex="-1"/g)).toBe(13);
  });

  it('labels a bar with its date, its count and the mean', () => {
    const markup = renderChart();

    expect(barTag(markup, '2025-03-14')).toContain('aria-label="Mar 14: 8. 7-day average: 3.4."');
  });

  it('labels a weekly bar with the days it covers', () => {
    const markup = renderChart({ bucket: 'week' });

    expect(barTag(markup, '2025-03-10')).toContain('aria-label="Mar 10 to Mar 16: 24.');
  });

  it('reads out the whole series when no bar is in focus', () => {
    expect(renderChart()).toMatch(
      /<p aria-live="polite"[^>]*>Total 45\. Peak 9 on Mar 7\. Mean 3\.2 a day\. 9 active of 14 days\.<\/p>/
    );
  });

  it('names the bars and the line in a legend', () => {
    const markup = renderChart({ barLabel: 'Deploys', windowDays: 3 });

    expect(markup).toContain('>Deploys</text>');
    expect(markup).toContain('>3-day average</text>');
  });

  it('draws a labelled target line when given one', () => {
    expect(renderChart()).not.toContain('data-target');
    expect(renderChart({ target: { value: 6, label: 'Goal: 6 a day' } })).toMatch(
      /data-target="Goal: 6 a day".*stroke-dasharray="6,4".*>Goal: 6 a day<\/text>/
    );
  });

  it('gives the same bars as a table', () => {
    const markup = renderChart();

    expect(markup).toContain('<caption>Deploys a day</caption>');
    expect(count(markup, /<tr>/g)).toBe(15);
    expect(markup).toContain('<th scope="row">Mar 14</th><td>Mar 14</td><td>8</td><td>3.4</td>');
    expect(markup).toContain('<td>4.0 over 1 days</td>');
    expect(markup).toContain('<table style="position:absolute');
    expect(renderChart({ table: 'visible' })).toContain('<table><caption>');
  });

  it('shows a message while loading, on an error and with nothing to draw', () => {
    expect(renderChart({ status: 'loading' })).toContain('Loading counts.');
    expect(renderChart({ status: 'error' })).toContain('role="alert"');
    expect(renderChart({ data: [] })).toContain('There are no days to show.');
    expect(renderChart({ data: [] })).not.toContain('<svg');
  });
});

describe('BarLineChartView', () => {
  it('marks the chosen bar as pressed, outlines it and reads it out', () => {
    const markup = renderView('2025-03-07');

    expect(barTag(markup, '2025-03-07')).toContain('aria-pressed="true"');
    expect(barTag(markup, '2025-03-07')).toContain('tabindex="0"');
    expect(markup).toContain('stroke="currentColor" stroke-width="1.5"');
    expect(markup).toMatch(/<p[^>]*>2025-03-07: 9\. 7-day average: 4\.2 over 5 days\.<\/p>/);
  });
});
