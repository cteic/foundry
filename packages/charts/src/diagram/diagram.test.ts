import { describe, expect, it } from 'vitest';

import { formatNumber, layoutDiagram } from './layout.js';
import { escapeXml, renderDiagramSvg } from './render.js';
import type { DiagramSpec } from './types.js';

const spec: DiagramSpec = {
  title: 'Request path',
  description: 'A client calls the edge, and the edge reads from the cache or the origin.',
  nodes: [
    { id: 'client', label: 'Client' },
    { id: 'edge', label: 'Edge worker', detail: ['Caches reads'], tone: 'highlight' },
    { id: 'cache', label: 'Cache' },
    { id: 'origin', label: 'Origin', tone: 'muted' },
  ],
  lanes: [['client'], ['edge'], ['cache', 'origin']],
  edges: [
    { from: 'client', to: 'edge', label: 'request' },
    { from: 'edge', to: 'cache' },
    { from: 'edge', to: 'origin', style: 'dashed', label: 'on miss' },
  ],
};

function node(layout: ReturnType<typeof layoutDiagram>, id: string) {
  const found = layout.nodes.find((n) => n.id === id);
  if (found === undefined) throw new Error(`no node ${id}`);
  return found;
}

describe('layoutDiagram', () => {
  it('places lanes left to right and stacks nodes within a lane', () => {
    const layout = layoutDiagram(spec);
    expect(node(layout, 'client').x).toBeLessThan(node(layout, 'edge').x);
    expect(node(layout, 'edge').x).toBeLessThan(node(layout, 'cache').x);
    expect(node(layout, 'cache').x).toBe(node(layout, 'origin').x);
    expect(node(layout, 'cache').y).toBeLessThan(node(layout, 'origin').y);
  });

  it('grows a node by one line per detail entry', () => {
    const layout = layoutDiagram(spec, { lineHeight: 20, paddingY: 10 });
    expect(node(layout, 'client').height).toBe(40);
    expect(node(layout, 'edge').height).toBe(60);
  });

  it('centres a short lane against the tallest lane', () => {
    const layout = layoutDiagram(spec);
    const client = node(layout, 'client');
    const cache = node(layout, 'cache');
    const origin = node(layout, 'origin');
    const laneMiddle = (cache.y + origin.y + origin.height) / 2;
    expect(client.y + client.height / 2).toBeCloseTo(laneMiddle, 5);
  });

  it('fits every node inside the reported size', () => {
    for (const direction of ['horizontal', 'vertical'] as const) {
      const layout = layoutDiagram(spec, { direction });
      for (const n of layout.nodes) {
        expect(n.x).toBeGreaterThanOrEqual(0);
        expect(n.y).toBeGreaterThanOrEqual(0);
        expect(n.x + n.width).toBeLessThanOrEqual(layout.width);
        expect(n.y + n.height).toBeLessThanOrEqual(layout.height);
      }
    }
  });

  it('runs lanes top to bottom when vertical', () => {
    const layout = layoutDiagram(spec, { direction: 'vertical' });
    expect(node(layout, 'client').y).toBeLessThan(node(layout, 'edge').y);
    expect(node(layout, 'cache').y).toBe(node(layout, 'origin').y);
    expect(node(layout, 'cache').x).toBeLessThan(node(layout, 'origin').x);
  });

  it('routes a cross-lane edge from the right side of one node to the left side of the next', () => {
    const layout = layoutDiagram(spec);
    const client = node(layout, 'client');
    const edge = node(layout, 'edge');
    const route = layout.edges[0];
    expect(route?.path.startsWith(`M${formatNumber(client.x + client.width)},`)).toBe(true);
    expect(
      route?.path.endsWith(`${formatNumber(edge.x)},${formatNumber(edge.y + edge.height / 2)}`)
    ).toBe(true);
  });

  it('lets a node override the default width and centres it in its lane', () => {
    const wide = {
      ...spec,
      nodes: spec.nodes.map((n) => (n.id === 'cache' ? { ...n, width: 260 } : n)),
    };
    const layout = layoutDiagram(wide, { nodeWidth: 200 });
    const cache = node(layout, 'cache');
    const origin = node(layout, 'origin');
    expect(cache.width).toBe(260);
    expect(origin.width).toBe(200);
    expect(origin.x + origin.width / 2).toBe(cache.x + cache.width / 2);
  });

  it('is deterministic', () => {
    expect(layoutDiagram(spec)).toEqual(layoutDiagram(spec));
  });

  it.each([
    [
      'a duplicate id',
      { ...spec, nodes: [...spec.nodes, { id: 'edge', label: 'Again' }] },
      /duplicate node id "edge"/,
    ],
    [
      'a node missing from every lane',
      { ...spec, lanes: [['client'], ['edge'], ['cache']] },
      /"origin" is not placed/,
    ],
    [
      'a lane naming an unknown node',
      { ...spec, lanes: [...spec.lanes, ['ghost']] },
      /unknown node "ghost"/,
    ],
    [
      'an edge naming an unknown node',
      { ...spec, edges: [{ from: 'client', to: 'ghost' }] },
      /unknown node "ghost"/,
    ],
    ['a self edge', { ...spec, edges: [{ from: 'edge', to: 'edge' }] }, /to itself/],
    ['a diagram with no nodes', { ...spec, nodes: [], lanes: [], edges: [] }, /at least one node/],
    ['an empty lane', { ...spec, lanes: [...spec.lanes, []] }, /lane 3 is empty/],
    [
      'a label wider than its node',
      {
        ...spec,
        nodes: spec.nodes.map((n) =>
          n.id === 'client' ? { ...n, label: 'A label far too long for this node' } : n
        ),
      },
      /too wide for node "client"/,
    ],
  ])('rejects %s', (_name, broken, message) => {
    expect(() => layoutDiagram(broken)).toThrow(message);
  });
});

describe('renderDiagramSvg', () => {
  const svg = renderDiagramSvg(spec, { idPrefix: 'req' });

  it('labels the root for assistive tech with the title and description', () => {
    expect(svg).toContain('role="img"');
    expect(svg).toContain('aria-labelledby="req-title req-desc"');
    expect(svg).toContain('<title id="req-title">Request path</title>');
    expect(svg).toContain('<desc id="req-desc">A client calls the edge');
  });

  it('keeps labels as real text', () => {
    expect(svg).toContain('>Edge worker</text>');
    expect(svg).toContain('>Caches reads</text>');
    expect(svg).toContain('>on miss</text>');
  });

  it('scopes the arrowhead id so two diagrams can share a page', () => {
    const other = renderDiagramSvg(spec, { idPrefix: 'other' });
    expect(svg).toContain('marker-end="url(#req-arrow)"');
    expect(other).toContain('marker-end="url(#other-arrow)"');
  });

  it('dashes only the dashed edges', () => {
    expect(svg.match(/stroke-dasharray/g)).toHaveLength(1);
  });

  it('themes through CSS custom properties with fallbacks', () => {
    expect(svg).toContain('var(--cteic-diagram-highlight-fill,#1f2937)');
    expect(svg).toContain('var(--cteic-diagram-edge,#6b7280)');
  });

  it('carries no script or external reference', () => {
    expect(svg).not.toMatch(/<script|href="http|xlink:href/);
  });

  it('escapes text', () => {
    const risky = renderDiagramSvg(
      {
        ...spec,
        title: 'A <b> & "c"',
        nodes: spec.nodes.map((n) => (n.id === 'client' ? { ...n, label: '<x>' } : n)),
      },
      { idPrefix: 'esc' }
    );
    expect(risky).toContain('<title id="esc-title">A &lt;b&gt; &amp; &quot;c&quot;</title>');
    expect(risky).toContain('>&lt;x&gt;</text>');
  });

  it('rejects an id prefix that is not a valid id', () => {
    expect(() => renderDiagramSvg(spec, { idPrefix: '1 bad' })).toThrow(/idPrefix/);
  });
});

describe('escapeXml', () => {
  it('escapes the five XML special characters', () => {
    expect(escapeXml(`<a href="x">'&'</a>`)).toBe(
      '&lt;a href=&quot;x&quot;&gt;&apos;&amp;&apos;&lt;/a&gt;'
    );
  });
});
