import type { SankeyLayout, SankeyLink, SankeyNode } from './sankey.js';

/** A node or a ribbon the reader has pointed at, focused or chosen. */
export interface SankeyMark {
  kind: 'node' | 'link';
  id: string;
}

/** Every node and ribbon on the routes through one mark. */
export interface SankeyTrace {
  nodeIds: ReadonlySet<string>;
  linkIds: ReadonlySet<string>;
}

/** What one mark stands for, as numbers and as a sentence. */
export interface SankeyReading {
  label: string;
  count: number;
  /** What `count` is a share of. */
  denominator: number;
  /** `count` over `denominator`, from 0 to 1. Null when the denominator is zero. */
  share: number | null;
  /** For example "Screened: 79 of 727 (10.9%)". */
  text: string;
}

export interface SankeyLabel {
  nodeId: string;
  /** The label, shortened when it is long. */
  text: string;
  /** The node's value. Never shortened. */
  count: number;
  x: number;
  /** Vertical centre of the text. */
  y: number;
}

export interface SankeyLabelOptions {
  /** Height one label needs, so that two never overlap. */
  lineHeight?: number;
  /** Space between a node and its label. */
  offset?: number;
  /** Labels longer than this are cut and end in an ellipsis. */
  maxCharacters?: number;
  /** The drawing's height. Labels are kept inside it. */
  height: number;
}

/** Shown where a share cannot be worked out. */
export const NO_SHARE = '–';

const EMPTY_TRACE: SankeyTrace = { nodeIds: new Set(), linkIds: new Set() };
const DEFAULT_LINE_HEIGHT = 16;
const DEFAULT_OFFSET = 8;
const DEFAULT_MAX_CHARACTERS = 28;
const ELLIPSIS = '…';

type Direction = 'source' | 'target';

interface MutableTrace {
  nodeIds: Set<string>;
  linkIds: Set<string>;
}

interface Walk {
  start: string;
  towards: Direction;
}

/** Follow ribbons from a node in one direction, as far as they go. */
function walk(links: SankeyLink[], { start, towards }: Walk, trace: MutableTrace): void {
  const from: Direction = towards === 'target' ? 'source' : 'target';
  const queue = [start];
  while (queue.length > 0) {
    const nodeId = queue.pop();
    if (nodeId === undefined) {
      continue;
    }
    trace.nodeIds.add(nodeId);
    for (const link of links) {
      if (link[from] === nodeId && !trace.linkIds.has(link.id)) {
        trace.linkIds.add(link.id);
        queue.push(link[towards]);
      }
    }
  }
}

/**
 * The whole route through a mark: everything that flows into it and everything
 * it flows on to. For a ribbon, that is what feeds its source and what its
 * target feeds. Empty when the mark is not in the layout.
 */
export function traceSankeyPath(layout: SankeyLayout, mark: SankeyMark | null): SankeyTrace {
  if (mark === null) {
    return EMPTY_TRACE;
  }
  const trace: MutableTrace = { nodeIds: new Set(), linkIds: new Set() };
  if (mark.kind === 'node') {
    if (!layout.nodes.some((node) => node.id === mark.id)) {
      return EMPTY_TRACE;
    }
    walk(layout.links, { start: mark.id, towards: 'source' }, trace);
    walk(layout.links, { start: mark.id, towards: 'target' }, trace);
    return trace;
  }
  const link = layout.links.find((candidate) => candidate.id === mark.id);
  if (link === undefined) {
    return EMPTY_TRACE;
  }
  trace.linkIds.add(link.id);
  walk(layout.links, { start: link.source, towards: 'source' }, trace);
  walk(layout.links, { start: link.target, towards: 'target' }, trace);
  return trace;
}

/** A share as a percentage with one decimal place, or a dash when there is none. */
export function formatShare(share: number | null): string {
  return share === null ? NO_SHARE : `${(share * 100).toFixed(1)}%`;
}

type Formatter = (value: number) => string;

function defaultFormat(value: number): string {
  return value.toLocaleString('en-US');
}

interface Counted {
  label: string;
  count: number;
  denominator: number;
}

function toReading({ label, count, denominator }: Counted, format: Formatter): SankeyReading {
  const share = denominator > 0 ? count / denominator : null;
  const text = `${label}: ${format(count)} of ${format(denominator)} (${formatShare(share)})`;
  return { label, count, denominator, share, text };
}

/**
 * The count behind a mark and what it is a share of. A node is read against
 * the diagram's total. A ribbon is read against the node it leaves.
 */
export function readSankeyMark(
  layout: SankeyLayout,
  mark: SankeyMark,
  format: Formatter = defaultFormat
): SankeyReading | null {
  const byId = new Map(layout.nodes.map((node) => [node.id, node]));
  if (mark.kind === 'node') {
    const node = byId.get(mark.id);
    if (node === undefined) {
      return null;
    }
    return toReading({ label: node.label, count: node.value, denominator: layout.total }, format);
  }
  const link = layout.links.find((candidate) => candidate.id === mark.id);
  const source = link === undefined ? undefined : byId.get(link.source);
  const target = link === undefined ? undefined : byId.get(link.target);
  if (link === undefined || source === undefined || target === undefined) {
    return null;
  }
  const label = `${source.label} to ${target.label}`;
  return toReading({ label, count: link.value, denominator: source.value }, format);
}

/** Cut a long label and end it with an ellipsis. A short one is returned as it is. */
export function fitSankeyLabel(label: string, maxCharacters: number): string {
  // Whole characters as a reader sees them, so an accent or emoji is never cut in half.
  const segments = new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(label);
  const characters = Array.from(segments, (part) => part.segment);
  if (characters.length <= maxCharacters) {
    return label;
  }
  const kept = characters.slice(0, Math.max(1, maxCharacters - 1)).join('');
  return `${kept.trimEnd()}${ELLIPSIS}`;
}

/** Move labels apart so none overlaps, then pull them back inside the height. */
function spread(centres: number[], lineHeight: number, height: number): number[] {
  const placed: number[] = [];
  let floor = lineHeight / 2;
  for (const centre of centres) {
    const y = Math.max(centre, floor);
    placed.push(y);
    floor = y + lineHeight;
  }
  let ceiling = height - lineHeight / 2;
  for (let index = placed.length - 1; index >= 0; index -= 1) {
    const y = Math.min(placed[index] ?? 0, ceiling);
    placed[index] = y;
    ceiling = y - lineHeight;
  }
  return placed;
}

function labelColumn(nodes: SankeyNode[], options: Required<SankeyLabelOptions>): SankeyLabel[] {
  const centres = nodes.map((node) => node.y + node.height / 2);
  const ys = spread(centres, options.lineHeight, options.height);
  return nodes.map((node, index) => ({
    nodeId: node.id,
    text: fitSankeyLabel(node.label, options.maxCharacters),
    count: node.value,
    x: node.x + node.width + options.offset,
    y: ys[index] ?? 0,
  }));
}

/**
 * Where each node's label goes: to the right of its node, centred on it. Leave
 * room for the last column's labels with the layout's right margin. Labels in
 * a column that would overlap are moved apart. A long label is shortened. Its
 * count is not.
 */
export function layoutSankeyLabels(
  layout: SankeyLayout,
  options: SankeyLabelOptions
): SankeyLabel[] {
  const settings: Required<SankeyLabelOptions> = {
    lineHeight: options.lineHeight ?? DEFAULT_LINE_HEIGHT,
    offset: options.offset ?? DEFAULT_OFFSET,
    maxCharacters: options.maxCharacters ?? DEFAULT_MAX_CHARACTERS,
    height: options.height,
  };
  const lastColumn = Math.max(0, ...layout.nodes.map((node) => node.column));
  const labels: SankeyLabel[] = [];
  for (let column = 0; column <= lastColumn; column += 1) {
    const nodes = layout.nodes.filter((node) => node.column === column);
    labels.push(...labelColumn(nodes, settings));
  }
  return labels;
}
