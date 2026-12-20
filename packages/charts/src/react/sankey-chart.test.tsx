import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import type { SankeyMark } from '../core/sankey-marks.js';
import type { SankeyLinkInput, SankeyNodeInput } from '../core/sankey.js';
import { createSankeyChartGeometry, isSameSankeyMark } from './sankey-chart-geometry.js';
import { SankeyChart, SankeyChartView } from './sankey-chart.js';

const nodes: SankeyNodeInput[] = [
  { id: 'wind', label: 'Wind', column: 0, color: '#111111' },
  { id: 'gas', label: 'Gas', column: 0 },
  { id: 'power', label: 'Electricity', column: 1 },
  { id: 'heat', label: 'Heat', column: 1 },
  { id: 'homes', label: 'Homes', column: 2 },
];
const links: SankeyLinkInput[] = [
  { source: 'wind', target: 'power', value: 1500 },
  { source: 'gas', target: 'power', value: 500 },
  { source: 'gas', target: 'heat', value: 500 },
  { source: 'power', target: 'homes', value: 2000 },
  { source: 'heat', target: 'homes', value: 500 },
];

function format(value: number): string {
  return value.toLocaleString('en-US');
}

function renderChart(props: Partial<Parameters<typeof SankeyChart>[0]> = {}): string {
  return renderToStaticMarkup(
    <SankeyChart nodes={nodes} links={links} ariaLabel="Energy flows" {...props} />
  );
}

function renderView(selected: SankeyMark | null): string {
  const geometry = createSankeyChartGeometry({
    nodes,
    links,
    width: 640,
    height: 300,
    formatValue: format,
  });
  if (geometry === null) {
    throw new Error('expected a geometry');
  }
  return renderToStaticMarkup(
    <SankeyChartView
      geometry={geometry}
      active={null}
      selected={selected}
      width={640}
      height={300}
      ariaLabel="Energy flows"
      formatValue={format}
      onHover={() => undefined}
      onFocus={() => undefined}
      onChoose={() => undefined}
    />
  );
}

function tagFor(markup: string, attribute: string): string {
  return new RegExp(`<(?:path|rect)[^>]*${attribute}[^>]*>`).exec(markup)?.[0] ?? '';
}

function count(markup: string, pattern: RegExp): number {
  return Array.from(markup.matchAll(pattern)).length;
}

describe('SankeyChart', () => {
  it('names the chart and makes every node and ribbon a focusable button', () => {
    const markup = renderChart();

    expect(markup).toContain('role="group" aria-label="Energy flows"');
    expect(count(markup, /role="button"/g)).toBe(nodes.length + links.length);
    expect(count(markup, /tabindex="0"/g)).toBe(nodes.length + links.length);
  });

  it('labels each mark with its count, what it is a share of and the percentage', () => {
    const markup = renderChart();

    expect(tagFor(markup, 'data-link="gas-&gt;heat"')).toContain(
      'aria-label="Gas to Heat: 500 of 1,000 (50.0%)"'
    );
    expect(tagFor(markup, 'data-node="power"')).toContain(
      'aria-label="Electricity: 2,000 of 2,500 (80.0%)"'
    );
  });

  it('colours a ribbon by the node it leaves', () => {
    const markup = renderChart();

    expect(tagFor(markup, 'data-link="wind-&gt;power"')).toContain('fill="#111111"');
  });

  it('prints each label with its count in full', () => {
    const markup = renderChart();

    expect(markup).toMatch(/Electricity<tspan[^>]*>2,000<\/tspan>/);
  });

  it('gives the same flows as a table, one row for each ribbon', () => {
    const markup = renderChart();

    expect(markup).toContain('<caption>Energy flows</caption>');
    expect(count(markup, /<tr>/g)).toBe(links.length + 1);
    expect(markup).toContain('<th scope="row">Gas</th><td>Heat</td><td>500</td><td>50.0%</td>');
  });

  it('keeps the table off the screen unless asked to show it', () => {
    expect(renderChart()).toContain('<table style="position:absolute');
    expect(renderChart({ table: 'visible' })).toContain('<table><caption>');
  });

  it('shows a status message while loading, and no drawing', () => {
    const markup = renderChart({ status: 'loading' });

    expect(markup).toContain('role="status"');
    expect(markup).toContain('Loading flows.');
    expect(markup).not.toContain('<svg');
  });

  it('shows an alert when the data could not be loaded', () => {
    const markup = renderChart({ status: 'error', errorMessage: 'No data today.' });

    expect(markup).toContain('role="alert"');
    expect(markup).toContain('No data today.');
  });

  it('says there is nothing to show when no link has a value', () => {
    const markup = renderChart({ links: [] });

    expect(markup).toContain('There are no flows to show.');
    expect(markup).not.toContain('<svg');
  });

  it('draws a single flow', () => {
    const markup = renderChart({ links: [{ source: 'wind', target: 'power', value: 3 }] });

    expect(count(markup, /role="button"/g)).toBe(3);
    expect(markup).toContain('aria-label="Wind to Electricity: 3 of 3 (100.0%)"');
  });
});

describe('SankeyChart when it is not ready', () => {
  it('does not read the data, so a formatter that throws cannot hide the message', () => {
    const markup = renderChart({
      status: 'loading',
      formatValue: () => {
        throw new Error('not ready');
      },
    });

    expect(markup).toContain('Loading flows.');
  });

  it('keeps every column inside a container narrower than its labels', () => {
    const geometry = createSankeyChartGeometry({
      nodes,
      links,
      width: 100,
      height: 300,
      formatValue: format,
    });
    const xs = geometry?.nodes.map((node) => node.x) ?? [];

    expect(Math.min(...xs)).toBeGreaterThanOrEqual(0);
    expect(xs.at(-1)).toBeGreaterThan(xs[0] ?? 0);
  });
});

describe('Sankey labels in the room they have', () => {
  const wordy: SankeyNodeInput[] = [
    { id: 'in', label: 'Visitors who opened the product page from a search', column: 0 },
    { id: 'mid', label: 'Added at least one item to the basket', column: 1 },
    { id: 'out', label: 'Abandoned the basket at the delivery step', column: 2 },
  ];
  const flows: SankeyLinkInput[] = [
    { source: 'in', target: 'mid', value: 12480 },
    { source: 'mid', target: 'out', value: 12480 },
  ];
  /** Where a label and its count end, at seven pixels a character and a gap of six. */
  function endOf(label: { x: number; text: string; count: number }): number {
    return label.x + (label.text.length + format(label.count).length) * 7 + 6;
  }

  it.each([880, 640, 340])('keeps every label and count inside a %i pixel chart', (width) => {
    const geometry = createSankeyChartGeometry({
      nodes: wordy,
      links: flows,
      width,
      height: 300,
      formatValue: format,
    });

    for (const label of geometry?.labels ?? []) {
      expect(endOf(label)).toBeLessThanOrEqual(width);
    }
    expect(geometry?.labels).toHaveLength(3);
  });

  it('ends a label before the next column starts', () => {
    const geometry = createSankeyChartGeometry({
      nodes: wordy,
      links: flows,
      width: 340,
      height: 300,
      formatValue: format,
    });
    const next = geometry?.nodes.find((node) => node.id === 'mid');
    const first = geometry?.labels.find((label) => label.nodeId === 'in');

    expect(first).toBeDefined();
    expect(first === undefined ? 0 : endOf(first)).toBeLessThanOrEqual(next?.x ?? 0);
    expect(first?.text.endsWith('…')).toBe(true);
  });

  it('leaves a label that fits as it is', () => {
    const geometry = createSankeyChartGeometry({
      nodes,
      links,
      width: 880,
      height: 300,
      formatValue: format,
    });

    expect(geometry?.labels.map((label) => label.text)).toEqual([
      'Wind',
      'Gas',
      'Electricity',
      'Heat',
      'Homes',
    ]);
  });
});

describe('SankeyChartView', () => {
  it('tells the reader how to use it when nothing is chosen', () => {
    expect(renderView(null)).toContain('Press Enter to choose it.');
  });

  it('marks the chosen ribbon as pressed and reads it out', () => {
    const markup = renderView({ kind: 'link', id: 'gas->heat' });

    expect(tagFor(markup, 'data-link="gas-&gt;heat"')).toContain('aria-pressed="true"');
    expect(markup).toContain('<p aria-live="polite"');
    expect(markup).toMatch(/<p[^>]*>Gas to Heat: 500 of 1,000 \(50\.0%\)<\/p>/);
  });

  it('lights the whole route through the chosen ribbon and dims the rest', () => {
    const markup = renderView({ kind: 'link', id: 'gas->heat' });

    expect(tagFor(markup, 'data-link="heat-&gt;homes"')).toContain('opacity="0.75"');
    expect(tagFor(markup, 'data-link="wind-&gt;power"')).toContain('opacity="0.12"');
    expect(tagFor(markup, 'data-node="wind"')).toContain('opacity="0.3"');
    expect(tagFor(markup, 'data-node="homes"')).toContain('opacity="1"');
  });

  it('outlines the chosen mark, so the choice does not rest on colour alone', () => {
    const markup = renderView({ kind: 'node', id: 'heat' });

    expect(tagFor(markup, 'data-node="heat"')).toContain('stroke="currentColor"');
  });
});

describe('isSameSankeyMark', () => {
  it('matches on kind and id', () => {
    expect(isSameSankeyMark({ kind: 'node', id: 'a' }, { kind: 'node', id: 'a' })).toBe(true);
    expect(isSameSankeyMark({ kind: 'node', id: 'a' }, { kind: 'link', id: 'a' })).toBe(false);
    expect(isSameSankeyMark(null, { kind: 'node', id: 'a' })).toBe(false);
  });
});
