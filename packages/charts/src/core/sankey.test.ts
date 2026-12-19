import { describe, expect, it } from 'vitest';

import {
  fitSankeyLabel,
  formatShare,
  layoutSankeyLabels,
  readSankeyMark,
  traceSankeyPath,
} from './sankey-marks.js';
import { layoutSankey, type SankeyInput, type SankeyLayout } from './sankey.js';

/** Energy from three sources, through two carriers, to three uses. */
const energy: SankeyInput = {
  nodes: [
    { id: 'wind', label: 'Wind', column: 0 },
    { id: 'gas', label: 'Gas', column: 0 },
    { id: 'solar', label: 'Solar', column: 0 },
    { id: 'power', label: 'Electricity', column: 1 },
    { id: 'heat', label: 'Heat', column: 1 },
    { id: 'homes', label: 'Homes', column: 2 },
    { id: 'industry', label: 'Industry', column: 2 },
    { id: 'losses', label: 'Losses', column: 2 },
  ],
  links: [
    { source: 'wind', target: 'power', value: 40 },
    { source: 'gas', target: 'power', value: 25 },
    { source: 'gas', target: 'heat', value: 20 },
    { source: 'solar', target: 'power', value: 15 },
    { source: 'power', target: 'homes', value: 35 },
    { source: 'power', target: 'industry', value: 30 },
    { source: 'power', target: 'losses', value: 15 },
    { source: 'heat', target: 'homes', value: 18 },
    { source: 'heat', target: 'losses', value: 2 },
  ],
};

const small: SankeyInput = {
  nodes: [
    { id: 'a', label: 'A', column: 0 },
    { id: 'b', label: 'B', column: 1 },
    { id: 'c', label: 'C', column: 1 },
  ],
  links: [
    { source: 'a', target: 'b', value: 30 },
    { source: 'a', target: 'c', value: 10 },
  ],
};

function lay(input: SankeyInput = energy): SankeyLayout {
  return layoutSankey(input, { width: 800, height: 400 });
}

function nodeOf(layout: SankeyLayout, id: string) {
  const node = layout.nodes.find((candidate) => candidate.id === id);
  if (node === undefined) {
    throw new Error(`no node ${id}`);
  }
  return node;
}

describe('layoutSankey', () => {
  it('places a small diagram at coordinates worked out by hand', () => {
    const layout = layoutSankey(small, { width: 212, height: 116 });

    expect(layout.scale).toBeCloseTo(2.1);
    expect(layout.nodes.map(({ id, x, y, height }) => ({ id, x, y, height }))).toEqual([
      { id: 'a', x: 8, y: 8, height: 84 },
      { id: 'b', x: 192, y: 8, height: 63 },
      { id: 'c', x: 192, y: 87, height: 21 },
    ]);
    expect(layout.links.map(({ id, path }) => ({ id, path }))).toEqual([
      { id: 'a->b', path: 'M20,8C106,8,106,8,192,8L192,71C106,71,106,71,20,71Z' },
      { id: 'a->c', path: 'M20,71C106,71,106,87,192,87L192,108C106,108,106,92,20,92Z' },
    ]);
  });

  it('draws one node for each node with flow and one ribbon for each link', () => {
    const layout = lay();

    expect(layout.nodes).toHaveLength(energy.nodes.length);
    expect(layout.links).toHaveLength(energy.links.length);
  });

  it('gives every ribbon a thickness in proportion to its value', () => {
    const layout = lay();

    for (const link of layout.links) {
      expect(link.thickness / link.value).toBeCloseTo(layout.scale, 1);
    }
  });

  it('makes the ribbons into a node add up to the height of that node', () => {
    const layout = lay();
    const power = nodeOf(layout, 'power');

    const arriving = layout.links
      .filter((link) => link.target === 'power')
      .reduce((sum, link) => sum + link.thickness, 0);
    const leaving = layout.links
      .filter((link) => link.source === 'power')
      .reduce((sum, link) => sum + link.thickness, 0);

    expect(arriving).toBeCloseTo(power.height, 1);
    expect(leaving).toBeCloseTo(power.height, 1);
  });

  it('returns the same layout for the same input', () => {
    expect(lay()).toEqual(lay());
  });

  it('keeps nodes in a column in the order they were given', () => {
    const layout = lay();
    const firstColumn = layout.nodes.filter((node) => node.column === 0);

    expect(firstColumn.map((node) => node.id)).toEqual(['wind', 'gas', 'solar']);
    expect(nodeOf(layout, 'wind').y).toBeLessThan(nodeOf(layout, 'gas').y);
  });

  it('puts every node of a column at the same x', () => {
    const layout = lay();

    expect(nodeOf(layout, 'homes').x).toBe(nodeOf(layout, 'losses').x);
    expect(nodeOf(layout, 'power').x).toBe(nodeOf(layout, 'heat').x);
  });

  it('stacks ribbons from one node in the order of the nodes they reach', () => {
    const layout = lay();
    const fromGas = layout.links.filter((link) => link.source === 'gas');
    const toPower = fromGas.find((link) => link.target === 'power');
    const toHeat = fromGas.find((link) => link.target === 'heat');

    expect(toPower?.sourceY).toBeLessThan(toHeat?.sourceY ?? 0);
  });

  it('keeps every node inside the drawing', () => {
    const layout = lay();

    for (const node of layout.nodes) {
      expect(node.y).toBeGreaterThanOrEqual(8);
      expect(node.y + node.height).toBeLessThanOrEqual(392.01);
    }
  });

  it('leaves out links it cannot draw', () => {
    const layout = lay({
      nodes: small.nodes,
      links: [
        ...small.links,
        { source: 'a', target: 'b', value: 0 },
        { source: 'a', target: 'c', value: -4 },
        { source: 'a', target: 'c', value: Number.NaN },
        { source: 'a', target: 'missing', value: 5 },
        { source: 'b', target: 'a', value: 5 },
        { source: 'b', target: 'c', value: 5 },
      ],
    });

    expect(layout.links.map((link) => link.id)).toEqual(['a->b', 'a->c']);
    expect(layout.total).toBe(40);
  });

  it('adds together two links between the same pair of nodes', () => {
    const layout = lay({
      nodes: small.nodes,
      links: [...small.links, { source: 'a', target: 'b', value: 5 }],
    });

    expect(layout.links.find((link) => link.id === 'a->b')?.value).toBe(35);
  });

  it('closes up gaps in the column numbers', () => {
    const layout = lay({
      nodes: [
        { id: 'a', label: 'A', column: 2 },
        { id: 'b', label: 'B', column: 9 },
      ],
      links: [{ source: 'a', target: 'b', value: 1 }],
    });

    expect(layout.nodes.map((node) => node.column)).toEqual([0, 1]);
  });

  it('returns nothing to draw when no link has a value', () => {
    const layout = lay({ nodes: small.nodes, links: [] });

    expect(layout).toEqual({ nodes: [], links: [], scale: 0, total: 0 });
  });

  it('draws a single flow at the full height', () => {
    const layout = lay({
      nodes: small.nodes,
      links: [{ source: 'a', target: 'b', value: 7 }],
    });

    expect(layout.nodes.map((node) => node.height)).toEqual([384, 384]);
  });
});

describe('layoutSankey with awkward input', () => {
  const fan = (count: number): SankeyInput => {
    const ends = Array.from({ length: count }, (_, index) => `end-${String(index)}`);
    return {
      nodes: [
        { id: 'start', label: 'Start', column: 0 },
        ...ends.map((id) => ({ id, label: id, column: 1 })),
      ],
      links: ends.map((target) => ({ source: 'start', target, value: 1 })),
    };
  };

  it('shrinks the gap when a column has more nodes than the gaps leave room for', () => {
    const layout = layoutSankey(fan(27), { width: 640, height: 420 });
    const last = layout.nodes.at(-1);

    expect(layout.scale).toBeGreaterThan(0);
    expect(layout.links.every((link) => link.thickness > 0)).toBe(true);
    expect((last?.y ?? 0) + (last?.height ?? 0)).toBeLessThanOrEqual(412.01);
  });

  it('never places a later column before an earlier one in a narrow drawing', () => {
    const layout = layoutSankey(small, {
      width: 100,
      height: 200,
      margin: { left: 2, right: 120 },
    });

    expect(nodeOf(layout, 'b').x).toBeGreaterThanOrEqual(nodeOf(layout, 'a').x);
  });

  it('keeps two links apart when their node ids contain the join', () => {
    const layout = lay({
      nodes: [
        { id: 'a->b', label: 'One', column: 0 },
        { id: 'a', label: 'Two', column: 0 },
        { id: 'c', label: 'Three', column: 1 },
        { id: 'b->c', label: 'Four', column: 1 },
      ],
      links: [
        { source: 'a->b', target: 'c', value: 3 },
        { source: 'a', target: 'b->c', value: 5 },
      ],
    });

    expect(layout.links.map((link) => link.value)).toEqual([3, 5]);
    expect(new Set(layout.links.map((link) => link.id)).size).toBe(2);
  });

  it('gives an empty layout when the values are too large to add up', () => {
    const layout = lay({
      nodes: small.nodes,
      links: [
        { source: 'a', target: 'b', value: 1e308 },
        { source: 'a', target: 'b', value: 1e308 },
      ],
    });

    expect(layout.nodes).toEqual([]);
  });

  it('hands each caller its own empty layout', () => {
    const first = lay({ nodes: [], links: [] });
    first.nodes.push(nodeOf(lay(), 'wind'));

    expect(lay({ nodes: [], links: [] }).nodes).toEqual([]);
  });

  it('keeps every label inside the drawing when there are more than fit', () => {
    const layout = layoutSankey(fan(20), { width: 600, height: 300, nodeGap: 2 });
    const ys = layoutSankeyLabels(layout, { height: 300, lineHeight: 16 }).map((label) => label.y);

    expect(Math.min(...ys)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...ys)).toBeLessThanOrEqual(300);
  });
});

describe('traceSankeyPath', () => {
  it('follows a ribbon back to its sources and on to its ends', () => {
    const trace = traceSankeyPath(lay(), { kind: 'link', id: 'heat->homes' });

    expect([...trace.nodeIds].sort()).toEqual(['gas', 'heat', 'homes']);
    expect([...trace.linkIds].sort()).toEqual(['gas->heat', 'heat->homes']);
  });

  it('follows a node in both directions', () => {
    const trace = traceSankeyPath(lay(), { kind: 'node', id: 'heat' });

    expect([...trace.nodeIds].sort()).toEqual(['gas', 'heat', 'homes', 'losses']);
    expect([...trace.linkIds].sort()).toEqual(['gas->heat', 'heat->homes', 'heat->losses']);
  });

  it('is empty for no mark and for a mark that is not in the diagram', () => {
    expect(traceSankeyPath(lay(), null).linkIds.size).toBe(0);
    expect(traceSankeyPath(lay(), { kind: 'node', id: 'coal' }).nodeIds.size).toBe(0);
    expect(traceSankeyPath(lay(), { kind: 'link', id: 'coal->power' }).linkIds.size).toBe(0);
  });
});

describe('readSankeyMark', () => {
  it('reads a ribbon as a share of the node it leaves', () => {
    const reading = readSankeyMark(lay(), { kind: 'link', id: 'gas->heat' });

    expect(reading).toMatchObject({ count: 20, denominator: 45 });
    expect(reading?.text).toBe('Gas to Heat: 20 of 45 (44.4%)');
  });

  it('reads a node as a share of the total', () => {
    const reading = readSankeyMark(lay(), { kind: 'node', id: 'power' });

    expect(reading?.text).toBe('Electricity: 80 of 100 (80.0%)');
  });

  it('reads a node above 100% when it passes on more than the first column sends', () => {
    const layout = lay({
      nodes: [...small.nodes, { id: 'd', label: 'D', column: 2 }],
      links: [
        { source: 'a', target: 'b', value: 10 },
        { source: 'b', target: 'd', value: 20 },
      ],
    });

    expect(readSankeyMark(layout, { kind: 'node', id: 'b' })?.text).toBe('B: 20 of 10 (200.0%)');
  });

  it('returns null for a mark that is not in the diagram', () => {
    expect(readSankeyMark(lay(), { kind: 'node', id: 'coal' })).toBeNull();
  });

  it('writes a dash, never NaN, when there is no share', () => {
    expect(formatShare(null)).toBe('–');
    expect(formatShare(0.085)).toBe('8.5%');
  });
});

describe('layoutSankeyLabels', () => {
  it('shortens a long label and leaves its count whole', () => {
    const layout = lay({
      nodes: [
        { id: 'a', label: 'District heating from recovered industrial waste heat', column: 0 },
        { id: 'b', label: 'B', column: 1 },
      ],
      links: [{ source: 'a', target: 'b', value: 1234567 }],
    });

    const [label] = layoutSankeyLabels(layout, { height: 400, maxCharacters: 20 });

    expect(label?.text).toBe('District heating fr…');
    expect(label?.count).toBe(1234567);
  });

  it('moves the labels of small nodes apart and keeps them inside the drawing', () => {
    const ends = Array.from({ length: 12 }, (_, index) => `end-${String(index)}`);
    const layout = layoutSankey(
      {
        nodes: [
          { id: 'start', label: 'Start', column: 0 },
          ...ends.map((id) => ({ id, label: id, column: 1 })),
        ],
        links: ends.map((target, index) => ({
          source: 'start',
          target,
          value: index === 0 ? 1000 : 1,
        })),
      },
      { width: 600, height: 300, nodeGap: 2 }
    );

    const ys = layoutSankeyLabels(layout, { height: 300, lineHeight: 16 })
      .filter((label) => label.nodeId !== 'start')
      .map((label) => label.y);

    for (let index = 1; index < ys.length; index += 1) {
      expect((ys[index] ?? 0) - (ys[index - 1] ?? 0)).toBeGreaterThanOrEqual(16);
    }
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(8);
    expect(Math.max(...ys)).toBeLessThanOrEqual(292);
  });

  it('keeps a short label as it is', () => {
    expect(fitSankeyLabel('Wind', 10)).toBe('Wind');
  });

  it('gives the ellipsis alone for a budget of one, and nothing for zero', () => {
    expect(fitSankeyLabel('Wind', 1)).toBe('…');
    expect(fitSankeyLabel('Wind', 0)).toBe('');
  });
});
