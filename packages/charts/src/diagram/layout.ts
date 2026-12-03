import type {
  DiagramDirection,
  DiagramLayout,
  DiagramLayoutOptions,
  DiagramNode,
  DiagramSpec,
  Point,
  PositionedNode,
  RoutedEdge,
} from './types.js';

type Options = Required<DiagramLayoutOptions>;

type Side = 'top' | 'right' | 'bottom' | 'left';

interface LaneItem {
  node: DiagramNode;
  width: number;
  height: number;
}

const defaults: Options = {
  direction: 'horizontal',
  nodeWidth: 200,
  fontSize: 14,
  lineHeight: 20,
  paddingX: 14,
  paddingY: 12,
  laneGap: 96,
  nodeGap: 20,
  margin: 8,
};

/** Average glyph width as a share of font size. Bold labels run wider than detail text. */
const LABEL_WIDTH_RATIO = 0.62;
const DETAIL_WIDTH_RATIO = 0.55;

/** Sides an edge leaves and enters by, for edges between lanes and within one lane. */
const MAIN_SIDES: Record<DiagramDirection, [Side, Side]> = {
  horizontal: ['right', 'left'],
  vertical: ['bottom', 'top'],
};
const CROSS_SIDES: Record<DiagramDirection, [Side, Side]> = {
  horizontal: ['bottom', 'top'],
  vertical: ['right', 'left'],
};

export function estimateTextWidth(text: string, fontSize: number, ratio: number): number {
  return text.length * fontSize * ratio;
}

/** Round to two decimals and format for an SVG attribute. */
export function formatNumber(value: number): string {
  return String(Math.round(value * 100) / 100);
}

function formatPoint(point: Point): string {
  return `${formatNumber(point.x)},${formatNumber(point.y)}`;
}

function checkTextFits(spec: DiagramSpec, node: DiagramNode, options: Options): void {
  const inner = (node.width ?? options.nodeWidth) - options.paddingX * 2;
  const lines: [string, number][] = [
    [node.label, LABEL_WIDTH_RATIO],
    ...(node.detail ?? []).map((text): [string, number] => [text, DETAIL_WIDTH_RATIO]),
  ];
  for (const [text, ratio] of lines) {
    if (estimateTextWidth(text, options.fontSize, ratio) > inner) {
      throw new Error(
        `Diagram "${spec.title}": "${text}" is too wide for node "${node.id}". Shorten it, split it into another detail line, or raise nodeWidth.`
      );
    }
  }
}

function validateNodes(spec: DiagramSpec, options: Options): Set<string> {
  const ids = new Set<string>();
  for (const node of spec.nodes) {
    if (ids.has(node.id)) {
      throw new Error(`Diagram "${spec.title}": duplicate node id "${node.id}".`);
    }
    ids.add(node.id);
    checkTextFits(spec, node, options);
  }
  return ids;
}

function validateLanes(spec: DiagramSpec, ids: ReadonlySet<string>): void {
  if (ids.size === 0) {
    throw new Error(`Diagram "${spec.title}": add at least one node.`);
  }
  const empty = spec.lanes.findIndex((lane) => lane.length === 0);
  if (empty !== -1) {
    throw new Error(`Diagram "${spec.title}": lane ${String(empty)} is empty.`);
  }
  const placed = new Set<string>();
  for (const id of spec.lanes.flat()) {
    if (!ids.has(id)) {
      throw new Error(`Diagram "${spec.title}": lane names unknown node "${id}".`);
    }
    if (placed.has(id)) {
      throw new Error(`Diagram "${spec.title}": node "${id}" is placed in more than one lane.`);
    }
    placed.add(id);
  }
  const missing = [...ids].find((id) => !placed.has(id));
  if (missing !== undefined) {
    throw new Error(`Diagram "${spec.title}": node "${missing}" is not placed in any lane.`);
  }
}

function validateEdges(spec: DiagramSpec, ids: ReadonlySet<string>): void {
  for (const edge of spec.edges) {
    const unknown = [edge.from, edge.to].find((id) => !ids.has(id));
    if (unknown !== undefined) {
      throw new Error(`Diagram "${spec.title}": edge names unknown node "${unknown}".`);
    }
    if (edge.from === edge.to) {
      throw new Error(`Diagram "${spec.title}": edge from "${edge.from}" to itself.`);
    }
  }
}

function anchor(node: PositionedNode, side: Side): Point {
  switch (side) {
    case 'top':
      return { x: node.x + node.width / 2, y: node.y };
    case 'right':
      return { x: node.x + node.width, y: node.y + node.height / 2 };
    case 'bottom':
      return { x: node.x + node.width / 2, y: node.y + node.height };
    case 'left':
      return { x: node.x, y: node.y + node.height / 2 };
  }
}

function isForward(from: PositionedNode, to: PositionedNode, direction: DiagramDirection): boolean {
  if (from.lane !== to.lane) {
    return to.lane > from.lane;
  }
  return direction === 'horizontal' ? to.y > from.y : to.x > from.x;
}

function curve(start: Point, end: Point, direction: DiagramDirection): string {
  const isHorizontal = direction === 'horizontal';
  const midX = (start.x + end.x) / 2;
  const midY = (start.y + end.y) / 2;
  const c1 = isHorizontal ? { x: midX, y: start.y } : { x: start.x, y: midY };
  const c2 = isHorizontal ? { x: midX, y: end.y } : { x: end.x, y: midY };
  return `M${formatPoint(start)} C${formatPoint(c1)} ${formatPoint(c2)} ${formatPoint(end)}`;
}

/** Cross-lane edges curve between facing sides; same-lane edges run straight. */
function route(
  from: PositionedNode,
  to: PositionedNode,
  direction: DiagramDirection
): Pick<RoutedEdge, 'path' | 'labelAt'> {
  const isSameLane = from.lane === to.lane;
  const [exit, entry] = (isSameLane ? CROSS_SIDES : MAIN_SIDES)[direction];
  const [startSide, endSide] = isForward(from, to, direction) ? [exit, entry] : [entry, exit];
  const start = anchor(from, startSide);
  const end = anchor(to, endSide);
  const labelAt = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
  const path = isSameLane
    ? `M${formatPoint(start)} L${formatPoint(end)}`
    : curve(start, end, direction);
  return { path, labelAt };
}

function buildLanes(spec: DiagramSpec, options: Options): LaneItem[][] {
  const byId = new Map(spec.nodes.map((node) => [node.id, node]));
  return spec.lanes.map((ids) =>
    ids.flatMap((id) => {
      const node = byId.get(id);
      if (node === undefined) {
        return [];
      }
      const lines = 1 + (node.detail?.length ?? 0);
      const width = node.width ?? options.nodeWidth;
      return [{ node, width, height: options.paddingY * 2 + options.lineHeight * lines }];
    })
  );
}

function crossExtent(lane: readonly LaneItem[], options: Options): number {
  const gaps = options.nodeGap * Math.max(lane.length - 1, 0);
  if (options.direction === 'horizontal') {
    return lane.reduce((sum, item) => sum + item.height, 0) + gaps;
  }
  return lane.reduce((sum, item) => sum + item.width, 0) + gaps;
}

function laneThickness(lane: readonly LaneItem[], options: Options): number {
  const sizes = lane.map((item) => (options.direction === 'horizontal' ? item.width : item.height));
  return Math.max(0, ...sizes);
}

function placeNodes(
  lanes: readonly LaneItem[][],
  options: Options
): { nodes: PositionedNode[]; mainExtent: number; crossTotal: number } {
  const isHorizontal = options.direction === 'horizontal';
  const maxCross = Math.max(0, ...lanes.map((lane) => crossExtent(lane, options)));
  const nodes: PositionedNode[] = [];
  let mainOffset = options.margin;

  lanes.forEach((lane, index) => {
    const thickness = laneThickness(lane, options);
    let crossOffset = options.margin + (maxCross - crossExtent(lane, options)) / 2;
    for (const { node, width, height } of lane) {
      const main = mainOffset + (thickness - (isHorizontal ? width : height)) / 2;
      const [x, y] = isHorizontal ? [main, crossOffset] : [crossOffset, main];
      nodes.push({ ...node, lane: index, x, y, width, height });
      crossOffset += (isHorizontal ? height : width) + options.nodeGap;
    }
    mainOffset += thickness + options.laneGap;
  });

  return {
    nodes,
    mainExtent: mainOffset - options.laneGap + options.margin,
    crossTotal: maxCross + options.margin * 2,
  };
}

/**
 * Place every node and route every edge. Pure: the same spec and options always
 * give the same layout, so it can run at build time and be snapshot-tested.
 */
export function layoutDiagram(
  spec: DiagramSpec,
  options: DiagramLayoutOptions = {}
): DiagramLayout {
  const resolved: Options = { ...defaults, ...options };
  const ids = validateNodes(spec, resolved);
  validateLanes(spec, ids);
  validateEdges(spec, ids);

  const { nodes, mainExtent, crossTotal } = placeNodes(buildLanes(spec, resolved), resolved);
  const placed = new Map(nodes.map((node) => [node.id, node]));
  const edges = spec.edges.flatMap((edge): RoutedEdge[] => {
    const from = placed.get(edge.from);
    const to = placed.get(edge.to);
    return from === undefined || to === undefined
      ? []
      : [{ ...edge, ...route(from, to, resolved.direction) }];
  });

  const isHorizontal = resolved.direction === 'horizontal';
  return {
    width: isHorizontal ? mainExtent : crossTotal,
    height: isHorizontal ? crossTotal : mainExtent,
    direction: resolved.direction,
    fontSize: resolved.fontSize,
    lineHeight: resolved.lineHeight,
    paddingX: resolved.paddingX,
    paddingY: resolved.paddingY,
    nodes,
    edges,
  };
}
