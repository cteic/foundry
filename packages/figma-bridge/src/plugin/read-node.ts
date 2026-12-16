import type { RawComponent, RawLayout, RawNode, RawPaint } from './raw-node.ts';
import { rgbToHex } from './variable-plan.ts';

function isSolid(paint: Paint): paint is SolidPaint {
  return paint.type === 'SOLID' && paint.visible !== false;
}

function readPaints(paints: readonly Paint[] | PluginAPI['mixed']): RawPaint[] {
  if (typeof paints === 'symbol') {
    return [];
  }
  return paints.filter(isSolid).map((paint) => ({
    hex: rgbToHex(paint.color),
    opacity: paint.opacity ?? 1,
    variableId: paint.boundVariables?.color?.id,
  }));
}

function isAlias(value: unknown): value is VariableAlias {
  return (
    typeof value === 'object' && value !== null && 'id' in value && typeof value.id === 'string'
  );
}

/** Single bound fields, such as `itemSpacing`, as field name to variable id. */
function readBound(node: SceneNode): Record<string, string> {
  const bound: Record<string, string> = {};
  for (const [field, value] of Object.entries(node.boundVariables ?? {})) {
    if (isAlias(value)) {
      bound[field] = value.id;
    }
  }
  return bound;
}

function readLayout(node: SceneNode): RawLayout | null {
  if (!('layoutMode' in node) || node.layoutMode === 'NONE') {
    return null;
  }
  return {
    mode: node.layoutMode,
    gap: node.itemSpacing,
    padding: [node.paddingTop, node.paddingRight, node.paddingBottom, node.paddingLeft],
  };
}

/** A property key is `label#12:0` in Figma; the snapshot keeps the part before the `#`. */
function readProperties(node: InstanceNode): Record<string, string | boolean> {
  return Object.fromEntries(
    Object.entries(node.componentProperties).map(([key, property]) => [
      key.split('#')[0] ?? key,
      property.value,
    ])
  );
}

async function readComponent(node: SceneNode): Promise<RawComponent | null> {
  if (node.type !== 'INSTANCE') {
    return null;
  }
  const main = await node.getMainComponentAsync();
  const set = main?.parent?.type === 'COMPONENT_SET' ? main.parent : main;
  return { name: set?.name ?? node.name, properties: readProperties(node) };
}

function readFills(node: SceneNode): RawPaint[] {
  return 'fills' in node ? readPaints(node.fills) : [];
}

function readStrokes(node: SceneNode): RawPaint[] {
  return 'strokes' in node ? readPaints(node.strokes) : [];
}

function readRadius(node: SceneNode): number | null {
  return 'cornerRadius' in node && typeof node.cornerRadius === 'number' ? node.cornerRadius : null;
}

function childrenOf(node: SceneNode): readonly SceneNode[] {
  return node.type !== 'INSTANCE' && 'children' in node ? node.children : [];
}

/** Copies a Figma node and its subtree into plain data for `toSnapshot`. */
export async function readNode(node: SceneNode): Promise<RawNode> {
  const children = await Promise.all(
    childrenOf(node)
      .filter((child) => child.visible)
      .map(readNode)
  );
  return {
    type: node.type,
    name: node.name,
    width: node.width,
    height: node.height,
    fills: readFills(node),
    strokes: readStrokes(node),
    radius: readRadius(node),
    layout: readLayout(node),
    bound: readBound(node),
    text:
      node.type === 'TEXT'
        ? {
            characters: node.characters,
            fontSize: typeof node.fontSize === 'number' ? node.fontSize : null,
          }
        : null,
    component: await readComponent(node),
    children,
  };
}
