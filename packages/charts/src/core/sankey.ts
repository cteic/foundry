import { closePath, cubicBezier, lineTo, moveTo } from './paths.js';

/** One box in a flow diagram. Nodes with the same `column` stack in the order given. */
export interface SankeyNodeInput {
  /** Unique within the diagram. */
  id: string;
  label: string;
  /** Columns run left to right in ascending order. Gaps are closed up. */
  column: number;
  color?: string;
}

/** A flow of `value` from one node to a node in a later column. */
export interface SankeyLinkInput {
  source: string;
  target: string;
  value: number;
}

export interface SankeyInput {
  nodes: SankeyNodeInput[];
  links: SankeyLinkInput[];
}

export interface SankeyMargin {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface SankeyLayoutOptions {
  width: number;
  height: number;
  /** Width of a node's bar. */
  nodeWidth?: number;
  /** Vertical space between two nodes in a column. */
  nodeGap?: number;
  margin?: Partial<SankeyMargin>;
}

export interface SankeyNode {
  id: string;
  label: string;
  /** Position of the node's column, counted from zero. */
  column: number;
  color: string | undefined;
  /** The larger of what flows in and what flows out. */
  value: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SankeyLink {
  /** `source` and `target` joined, unique within the diagram. */
  id: string;
  source: string;
  target: string;
  value: number;
  /** Height of the ribbon, in the same scale as every node. */
  thickness: number;
  /** Top edge of the ribbon where it leaves its source. */
  sourceY: number;
  /** Top edge of the ribbon where it meets its target. */
  targetY: number;
  /** A closed SVG path for the ribbon. */
  path: string;
}

export interface SankeyLayout {
  nodes: SankeyNode[];
  links: SankeyLink[];
  /** Pixels per unit of value, the same for every node and ribbon. */
  scale: number;
  /** What flows out of the first column. */
  total: number;
}

const DEFAULT_NODE_WIDTH = 12;
const DEFAULT_NODE_GAP = 16;
const DEFAULT_MARGIN: SankeyMargin = { top: 8, right: 8, bottom: 8, left: 8 };
const PRECISION = 100;
const MOST_HEIGHT_FOR_GAPS = 0.5;

interface Frame {
  left: number;
  top: number;
  innerWidth: number;
  innerHeight: number;
  nodeWidth: number;
  nodeGap: number;
}

/** Two decimal places, so a layout prints the same on every machine. */
function round(value: number): number {
  return Math.round(value * PRECISION) / PRECISION;
}

/**
 * The id of the link between two nodes. Each node id is percent-encoded, so
 * an id that holds `->` cannot be mistaken for the join: `a->b` to `c` and
 * `a` to `b->c` get different ids. A plain id such as `gas` is unchanged.
 */
export function sankeyLinkId(source: string, target: string): string {
  return `${encodeURIComponent(source)}->${encodeURIComponent(target)}`;
}

/** A new empty layout each time, so one caller cannot change another's. */
function emptyLayout(): SankeyLayout {
  return { nodes: [], links: [], scale: 0, total: 0 };
}

function createFrame(options: SankeyLayoutOptions): Frame {
  const margin = { ...DEFAULT_MARGIN, ...options.margin };
  return {
    left: margin.left,
    top: margin.top,
    innerWidth: Math.max(0, options.width - margin.left - margin.right),
    innerHeight: Math.max(0, options.height - margin.top - margin.bottom),
    nodeWidth: options.nodeWidth ?? DEFAULT_NODE_WIDTH,
    nodeGap: options.nodeGap ?? DEFAULT_NODE_GAP,
  };
}

/**
 * Links that can be drawn: a positive, finite value between two known nodes,
 * running from an earlier column to a later one. Two links between the same
 * pair of nodes are added together.
 */
function usableLinks(input: SankeyInput): SankeyLinkInput[] {
  const columns = new Map(input.nodes.map((node) => [node.id, node.column]));
  const merged = new Map<string, SankeyLinkInput>();
  for (const link of input.links) {
    const from = columns.get(link.source);
    const to = columns.get(link.target);
    const isForward = from !== undefined && to !== undefined && from < to;
    if (!isForward || !Number.isFinite(link.value) || link.value <= 0) {
      continue;
    }
    const id = sankeyLinkId(link.source, link.target);
    const value = (merged.get(id)?.value ?? 0) + link.value;
    merged.set(id, { source: link.source, target: link.target, value });
  }
  return [...merged.values()];
}

function sumBy(links: SankeyLinkInput[], end: 'source' | 'target'): Map<string, number> {
  const sums = new Map<string, number>();
  for (const link of links) {
    sums.set(link[end], (sums.get(link[end]) ?? 0) + link.value);
  }
  return sums;
}

interface SizedNode {
  input: SankeyNodeInput;
  column: number;
  value: number;
}

/** Nodes that carry flow, with their column numbers closed up to 0, 1, 2. */
function sizeNodes(input: SankeyInput, links: SankeyLinkInput[]): SizedNode[] {
  const flowOut = sumBy(links, 'source');
  const flowIn = sumBy(links, 'target');
  const withFlow = input.nodes
    .map((node) => ({
      input: node,
      value: Math.max(flowOut.get(node.id) ?? 0, flowIn.get(node.id) ?? 0),
    }))
    .filter((node) => node.value > 0);
  const columns = [...new Set(withFlow.map((node) => node.input.column))].sort((a, b) => a - b);
  return withFlow.map((node) => ({ ...node, column: columns.indexOf(node.input.column) }));
}

function groupByColumn(nodes: SizedNode[]): SizedNode[][] {
  const groups: SizedNode[][] = [];
  for (const node of nodes) {
    const group = groups[node.column] ?? [];
    group.push(node);
    groups[node.column] = group;
  }
  return groups;
}

/**
 * The frame with a gap that fits. A column with many nodes would spend the
 * whole height on gaps, so the gap shrinks until gaps take half the height at
 * most.
 */
function fitGap(groups: SizedNode[][], frame: Frame): Frame {
  const most = Math.max(...groups.map((group) => group.length));
  if (most < 2) {
    return frame;
  }
  const room = (frame.innerHeight * MOST_HEIGHT_FOR_GAPS) / (most - 1);
  return { ...frame, nodeGap: Math.min(frame.nodeGap, room) };
}

/** The largest scale at which the fullest column still fits the height. */
function fitScale(groups: SizedNode[][], frame: Frame): number {
  const scales = groups.map((group) => {
    const room = frame.innerHeight - frame.nodeGap * (group.length - 1);
    const value = group.reduce((sum, node) => sum + node.value, 0);
    return Math.max(0, room) / value;
  });
  return Math.min(...scales);
}

function placeNodes(groups: SizedNode[][], frame: Frame, scale: number): SankeyNode[] {
  const room = Math.max(0, frame.innerWidth - frame.nodeWidth);
  const step = groups.length > 1 ? room / (groups.length - 1) : 0;
  return groups.flatMap((group, column) => {
    let y = frame.top;
    return group.map((node) => {
      const height = node.value * scale;
      const placed: SankeyNode = {
        id: node.input.id,
        label: node.input.label,
        column,
        color: node.input.color,
        value: node.value,
        x: round(frame.left + column * step),
        y: round(y),
        width: frame.nodeWidth,
        height: round(height),
      };
      y += height + frame.nodeGap;
      return placed;
    });
  });
}

interface RibbonEnds {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  thickness: number;
}

/** A closed band between two vertical edges, curved so it leaves and arrives level. */
function ribbonPath({ x0, x1, y0, y1, thickness }: RibbonEnds): string {
  const middle = round((x0 + x1) / 2);
  const [top0, top1] = [round(y0), round(y1)];
  const [bottom0, bottom1] = [round(y0 + thickness), round(y1 + thickness)];
  return [
    moveTo(x0, top0),
    cubicBezier(middle, top0, middle, top1, x1, top1),
    lineTo(x1, bottom1),
    cubicBezier(middle, bottom1, middle, bottom0, x0, bottom0),
    closePath(),
  ].join('');
}

/**
 * Where each ribbon sits on its node. Ribbons leave and arrive in the order
 * of the node at their far end, so two ribbons from one node to the same
 * column do not cross. A ribbon that skips a column can cross others.
 */
function stackOffsets(
  links: SankeyLinkInput[],
  nodes: SankeyNode[],
  end: 'source' | 'target'
): Map<string, number> {
  const far = end === 'source' ? 'target' : 'source';
  const order = new Map(nodes.map((node, index) => [node.id, index]));
  const sorted = [...links].sort((a, b) => (order.get(a[far]) ?? 0) - (order.get(b[far]) ?? 0));
  const used = new Map<string, number>();
  const offsets = new Map<string, number>();
  for (const link of sorted) {
    const offset = used.get(link[end]) ?? 0;
    offsets.set(sankeyLinkId(link.source, link.target), offset);
    used.set(link[end], offset + link.value);
  }
  return offsets;
}

function placeLinks(links: SankeyLinkInput[], nodes: SankeyNode[], scale: number): SankeyLink[] {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const leaving = stackOffsets(links, nodes, 'source');
  const arriving = stackOffsets(links, nodes, 'target');
  const placed: SankeyLink[] = [];
  for (const link of links) {
    const source = byId.get(link.source);
    const target = byId.get(link.target);
    if (source === undefined || target === undefined) {
      continue;
    }
    const id = sankeyLinkId(link.source, link.target);
    const sourceY = source.y + (leaving.get(id) ?? 0) * scale;
    const targetY = target.y + (arriving.get(id) ?? 0) * scale;
    const thickness = link.value * scale;
    placed.push({
      id,
      source: link.source,
      target: link.target,
      value: link.value,
      thickness: round(thickness),
      sourceY: round(sourceY),
      targetY: round(targetY),
      path: ribbonPath({
        x0: round(source.x + source.width),
        x1: target.x,
        y0: sourceY,
        y1: targetY,
        thickness,
      }),
    });
  }
  return placed;
}

/**
 * Lay out a flow diagram: nodes in columns, joined by ribbons whose thickness
 * is proportional to their value. Every node and ribbon shares one scale, so a
 * ribbon twice as thick carries twice as much. The same input always gives the
 * same output.
 *
 * Links with a value that is zero, negative or not a number are left out, as
 * are links to a node that does not exist or that run backwards. A node with
 * no flow is left out too. Values too large to add up give an empty layout.
 *
 * A column with too many nodes for `nodeGap` gets a smaller gap, so every
 * ribbon keeps a thickness. A drawing too narrow for its columns stacks them
 * at the left edge and never places a later column before an earlier one.
 */
export function layoutSankey(input: SankeyInput, options: SankeyLayoutOptions): SankeyLayout {
  const links = usableLinks(input);
  const sized = sizeNodes(input, links);
  const groups = groupByColumn(sized);
  const total = (groups[0] ?? []).reduce((sum, node) => sum + node.value, 0);
  const isDrawable = sized.every((node) => Number.isFinite(node.value)) && Number.isFinite(total);
  if (sized.length === 0 || !isDrawable) {
    return emptyLayout();
  }
  const frame = fitGap(groups, createFrame(options));
  const scale = fitScale(groups, frame);
  const nodes = placeNodes(groups, frame, scale);
  return { nodes, links: placeLinks(links, nodes, scale), scale, total };
}
