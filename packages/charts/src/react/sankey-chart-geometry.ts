import {
  fitSankeyLabel,
  layoutSankeyLabels,
  readSankeyMark,
  type SankeyLabel,
  type SankeyMark,
  type SankeyReading,
} from '../core/sankey-marks.js';
import {
  layoutSankey,
  type SankeyInput,
  type SankeyLayout,
  type SankeyLink,
  type SankeyNode,
} from '../core/sankey.js';

/** Used in turn for nodes that set no colour of their own. */
export const sankeyColors = [
  '#3b8eea',
  '#f0803c',
  '#3dbb7e',
  '#e5484d',
  '#d6a419',
  '#e668a7',
  '#8e6fe0',
  '#26b3c4',
] as const;

const FALLBACK_COLOR = sankeyColors[0];
const NARROW_WIDTH = 520;
const WIDE = { labelSpace: 190, maxCharacters: 28 };
const NARROW = { labelSpace: 120, maxCharacters: 14 };
const MARGIN = { top: 8, bottom: 8, left: 2 };
/** Labels never take more of the width than this, however narrow the chart. */
const MOST_WIDTH_FOR_LABELS = 0.4;

/** Average width of one character of a label, in pixels. */
const CHARACTER_WIDTH = 7;
/** Space between a label and its count, and between a count and the next column. */
const COUNT_GAP = 6;

type Formatter = (value: number) => string;

export interface SankeyGeometryOptions extends SankeyInput {
  width: number;
  height: number;
  formatValue: Formatter;
}

export interface SankeyDrawnNode extends SankeyNode {
  fill: string;
  reading: SankeyReading;
}

export interface SankeyDrawnLink extends SankeyLink {
  fill: string;
  reading: SankeyReading;
}

export interface SankeyChartGeometry {
  layout: SankeyLayout;
  nodes: SankeyDrawnNode[];
  links: SankeyDrawnLink[];
  labels: SankeyLabel[];
}

function colorNodes(nodes: SankeyNode[]): Map<string, string> {
  return new Map(
    nodes.map((node, index) => [
      node.id,
      node.color ?? sankeyColors[index % sankeyColors.length] ?? FALLBACK_COLOR,
    ])
  );
}

function read(layout: SankeyLayout, mark: SankeyMark, format: Formatter): SankeyReading {
  return (
    readSankeyMark(layout, mark, format) ?? {
      label: mark.id,
      count: 0,
      denominator: 0,
      share: null,
      text: mark.id,
    }
  );
}

interface LabelRoom {
  layout: SankeyLayout;
  width: number;
  maxCharacters: number;
  formatValue: Formatter;
}

/**
 * Shorten each label to the room it has: up to the next column, or to the edge
 * of the drawing for the last one. The count takes its room first, so it is
 * never the part that is cut.
 */
function fitLabels(labels: SankeyLabel[], room: LabelRoom): SankeyLabel[] {
  const nodes = new Map(room.layout.nodes.map((node) => [node.id, node]));
  const columns = [...new Set(room.layout.nodes.map((node) => node.x))].sort((a, b) => a - b);
  return labels.map((label) => {
    const node = nodes.get(label.nodeId);
    if (node === undefined) {
      return label;
    }
    const nextColumn = columns.find((x) => x > node.x);
    const end = nextColumn === undefined ? room.width : nextColumn - COUNT_GAP;
    const count = room.formatValue(label.count).length * CHARACTER_WIDTH + COUNT_GAP;
    const budget = Math.floor((end - label.x - count) / CHARACTER_WIDTH);
    const most = Math.min(room.maxCharacters, Math.max(1, budget));
    return { ...label, text: fitSankeyLabel(node.label, most) };
  });
}

/**
 * Everything the drawing needs: the layout, a colour for each node, a ribbon
 * coloured by the node it leaves, the labels and the reading behind each mark.
 * Null when there is no flow to draw.
 */
export function createSankeyChartGeometry(
  options: SankeyGeometryOptions
): SankeyChartGeometry | null {
  const { width, height, formatValue } = options;
  const fit = width < NARROW_WIDTH ? NARROW : WIDE;
  const layout = layoutSankey(options, {
    width,
    height,
    margin: { ...MARGIN, right: Math.min(fit.labelSpace, width * MOST_WIDTH_FOR_LABELS) },
  });
  if (layout.nodes.length === 0) {
    return null;
  }
  const fills = colorNodes(layout.nodes);
  return {
    layout,
    nodes: layout.nodes.map((node) => ({
      ...node,
      fill: fills.get(node.id) ?? FALLBACK_COLOR,
      reading: read(layout, { kind: 'node', id: node.id }, formatValue),
    })),
    links: layout.links.map((link) => ({
      ...link,
      fill: fills.get(link.source) ?? FALLBACK_COLOR,
      reading: read(layout, { kind: 'link', id: link.id }, formatValue),
    })),
    labels: fitLabels(layoutSankeyLabels(layout, { height, maxCharacters: fit.maxCharacters }), {
      layout,
      width,
      maxCharacters: fit.maxCharacters,
      formatValue,
    }),
  };
}

/** The same mark, or not: two marks match on kind and id. */
export function isSameSankeyMark(a: SankeyMark | null, b: SankeyMark | null): boolean {
  return a !== null && b !== null && a.kind === b.kind && a.id === b.id;
}
