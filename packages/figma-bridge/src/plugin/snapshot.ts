import { SNAPSHOT_SCHEMA } from '../schema.ts';
import type { RawNode, RawPaint } from './raw-node.ts';

export type WarningKind =
  'raw-colour' | 'raw-spacing' | 'raw-radius' | 'raw-font-size' | 'detached' | 'truncated';

/** Something in the frame that code cannot reproduce from tokens and components alone. */
export interface SnapshotWarning {
  path: string;
  kind: WarningKind;
  detail: string;
}

export interface SnapshotNode {
  type: string;
  name: string;
  size: string;
  component?: { name: string; properties: Readonly<Record<string, string | boolean>> };
  layout?: { direction: string; gap: string; padding: string };
  fill?: string;
  stroke?: string;
  radius?: string;
  text?: string;
  fontSize?: string;
  children?: SnapshotNode[];
}

/** A frame as the repo receives it: tokens and component names, not pixels. */
export interface Snapshot {
  schema: typeof SNAPSHOT_SCHEMA;
  file: string;
  theme: string;
  root: SnapshotNode;
  components: Readonly<Record<string, number>>;
  warnings: readonly SnapshotWarning[];
}

export interface SnapshotContext {
  file: string;
  theme: string;
  /** Variable id to variable name, such as `color/primary` or `space/md`. */
  variableNames: ReadonlyMap<string, string>;
  /** Foundry component names, to catch a frame that copies one instead of using it. */
  componentNames: ReadonlySet<string>;
}

/** Past this many nodes the snapshot stops descending, to keep it small enough to read. */
export const MAX_NODES = 1500;

interface Walk {
  context: SnapshotContext;
  warnings: SnapshotWarning[];
  components: Record<string, number>;
  visited: number;
}

interface Site {
  walk: Walk;
  node: RawNode;
  path: string;
}

function warn(site: Site, kind: WarningKind, detail: string) {
  site.walk.warnings.push({ path: site.path, kind, detail });
}

function lookup(site: Site, variableId: string | undefined): string | undefined {
  return variableId === undefined ? undefined : site.walk.context.variableNames.get(variableId);
}

function describePaint(site: Site, paints: readonly RawPaint[]): string | undefined {
  const [paint] = paints;
  if (paint === undefined) {
    return undefined;
  }
  const name = lookup(site, paint.variableId);
  if (name !== undefined) {
    return name;
  }
  warn(site, 'raw-colour', `${paint.hex} is not a colour role`);
  return paint.opacity < 1
    ? `${paint.hex} at ${String(Math.round(paint.opacity * 100))}%`
    : paint.hex;
}

function measure(site: Site, field: string, value: number): string {
  const name = lookup(site, site.node.bound[field]);
  if (name !== undefined) {
    return name;
  }
  if (value === 0) {
    return '0';
  }
  const kind = field.endsWith('Radius') ? 'raw-radius' : 'raw-spacing';
  warn(site, kind, `${field} ${String(value)}px is not a token`);
  return `${String(value)}px`;
}

/** CSS shorthand order and collapsing: one value, two values, or all four. */
export function collapsePadding(sides: readonly [string, string, string, string]): string {
  const [top, right, bottom, left] = sides;
  if (top === bottom && right === left) {
    return top === right ? top : `${top} ${right}`;
  }
  return sides.join(' ');
}

function describeLayout(site: Site): SnapshotNode['layout'] {
  const { layout } = site.node;
  if (layout === null) {
    return undefined;
  }
  const [top, right, bottom, left] = layout.padding;
  const padding: [string, string, string, string] = [
    measure(site, 'paddingTop', top),
    measure(site, 'paddingRight', right),
    measure(site, 'paddingBottom', bottom),
    measure(site, 'paddingLeft', left),
  ];
  const direction = layout.mode.toLowerCase();
  return {
    direction,
    gap: measure(site, 'itemSpacing', layout.gap),
    padding: collapsePadding(padding),
  };
}

function describeText(site: Site): Pick<SnapshotNode, 'text' | 'fontSize'> {
  const { text } = site.node;
  if (text === null) {
    return {};
  }
  const bound = lookup(site, site.node.bound.fontSize);
  if (bound !== undefined || text.fontSize === null) {
    return { text: text.characters, ...(bound === undefined ? {} : { fontSize: bound }) };
  }
  warn(site, 'raw-font-size', `font size ${String(text.fontSize)}px is not a token`);
  return { text: text.characters, fontSize: `${String(text.fontSize)}px` };
}

function describeRadius(site: Site): string | undefined {
  const { radius } = site.node;
  return radius === null || radius === 0 ? undefined : measure(site, 'topLeftRadius', radius);
}

function describeChildren(site: Site): SnapshotNode[] | undefined {
  const { walk, node, path } = site;
  if (node.children.length === 0) {
    return undefined;
  }
  if (walk.visited >= MAX_NODES) {
    warn(site, 'truncated', `${String(node.children.length)} children left out`);
    return undefined;
  }
  return node.children.map((child) => visit({ walk, node: child, path: `${path}/${child.name}` }));
}

function optional<Key extends keyof SnapshotNode>(key: Key, value: SnapshotNode[Key] | undefined) {
  return value === undefined ? {} : { [key]: value };
}

function visit(site: Site): SnapshotNode {
  const { walk, node } = site;
  walk.visited += 1;
  const base = {
    type: node.type,
    name: node.name,
    size: `${String(Math.round(node.width))}×${String(Math.round(node.height))}`,
  };
  if (node.component !== null) {
    walk.components[node.component.name] = (walk.components[node.component.name] ?? 0) + 1;
    return { ...base, component: node.component };
  }
  if (node.type !== 'COMPONENT' && walk.context.componentNames.has(node.name)) {
    warn(
      site,
      'detached',
      `"${node.name}" looks like the Foundry component but is not an instance`
    );
  }
  return {
    ...base,
    ...optional('layout', describeLayout(site)),
    ...optional('fill', describePaint(site, node.fills)),
    ...optional('stroke', describePaint(site, node.strokes)),
    ...optional('radius', describeRadius(site)),
    ...describeText(site),
    ...optional('children', describeChildren(site)),
  };
}

/**
 * Describes a frame by the tokens and components it uses. An instance is one line, its
 * component and properties, because the code already has that component. Anything not tied to
 * a token is listed in `warnings`, so the code side knows what it cannot reproduce exactly.
 */
export function toSnapshot(root: RawNode, context: SnapshotContext): Snapshot {
  const walk: Walk = { context, warnings: [], components: {}, visited: 0 };
  const tree = visit({ walk, node: root, path: root.name });
  return {
    schema: SNAPSHOT_SCHEMA,
    file: context.file,
    theme: context.theme,
    root: tree,
    components: walk.components,
    warnings: walk.warnings,
  };
}
