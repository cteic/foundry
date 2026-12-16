import type { ColorRole, FontSizeName, RadiusName, SpaceName } from '@cteic/tokens';

/** What every builder needs: the file's Foundry variables by name, and the loaded fonts. */
export interface Kit {
  variables: ReadonlyMap<string, Variable>;
  fonts: { regular: FontName; bold: FontName; mono: FontName };
}

export interface TextSpec {
  characters: string;
  role: ColorRole;
  size: FontSizeName;
  font?: 'regular' | 'bold' | 'mono';
}

export interface LayoutSpec {
  direction: 'HORIZONTAL' | 'VERTICAL';
  gap?: SpaceName | undefined;
  padX?: SpaceName | undefined;
  padY?: SpaceName | undefined;
}

/** Marks a node this plugin made, so a later run can find it instead of drawing it twice. */
export const GENERATED_KEY = 'foundry';

export function variable(kit: Kit, name: string): Variable {
  const found = kit.variables.get(name);
  if (found === undefined) {
    throw new Error(`Variable ${name} is missing. Run "Sync tokens" first.`);
  }
  return found;
}

export function rolePaint(kit: Kit, role: ColorRole): SolidPaint {
  const base: SolidPaint = { type: 'SOLID', color: { r: 0, g: 0, b: 0 } };
  return figma.variables.setBoundVariableForPaint(base, 'color', variable(kit, `color/${role}`));
}

export function fill(kit: Kit, node: MinimalFillsMixin, role: ColorRole | null) {
  node.fills = role === null ? [] : [rolePaint(kit, role)];
}

export function stroke(kit: Kit, node: MinimalStrokesMixin, role: ColorRole) {
  node.strokes = [rolePaint(kit, role)];
  node.strokeWeight = 1;
}

export function bindRadius(kit: Kit, node: FrameNode | ComponentNode, name: RadiusName) {
  const radius = variable(kit, `radius/${name}`);
  for (const corner of [
    'topLeftRadius',
    'topRightRadius',
    'bottomLeftRadius',
    'bottomRightRadius',
  ] as const) {
    node.setBoundVariable(corner, radius);
  }
}

/** Hugging auto-layout with token-bound gap and padding, the Figma form of a CSS flex box. */
export function layout(kit: Kit, node: FrameNode | ComponentNode, spec: LayoutSpec) {
  node.layoutMode = spec.direction;
  node.primaryAxisSizingMode = 'AUTO';
  node.counterAxisSizingMode = 'AUTO';
  node.counterAxisAlignItems = spec.direction === 'HORIZONTAL' ? 'CENTER' : 'MIN';
  node.fills = [];
  if (spec.gap !== undefined) {
    node.setBoundVariable('itemSpacing', variable(kit, `space/${spec.gap}`));
  }
  if (spec.padX !== undefined) {
    node.setBoundVariable('paddingLeft', variable(kit, `space/${spec.padX}`));
    node.setBoundVariable('paddingRight', variable(kit, `space/${spec.padX}`));
  }
  if (spec.padY !== undefined) {
    node.setBoundVariable('paddingTop', variable(kit, `space/${spec.padY}`));
    node.setBoundVariable('paddingBottom', variable(kit, `space/${spec.padY}`));
  }
}

export function text(kit: Kit, spec: TextSpec): TextNode {
  const node = figma.createText();
  node.fontName = kit.fonts[spec.font ?? 'regular'];
  node.characters = spec.characters;
  node.setBoundVariable('fontSize', variable(kit, `font-size/${spec.size}`));
  fill(kit, node, spec.role);
  return node;
}

export function frame(kit: Kit, name: string, spec: LayoutSpec): FrameNode {
  const node = figma.createFrame();
  node.name = name;
  layout(kit, node, spec);
  return node;
}

export function markGenerated(node: BaseNode, value: string) {
  node.setPluginData(GENERATED_KEY, value);
}

/** Inter is always in Figma. A missing mono font falls back to Inter rather than failing. */
export async function loadFonts(): Promise<Kit['fonts']> {
  const regular = { family: 'Inter', style: 'Regular' };
  const bold = { family: 'Inter', style: 'Semi Bold' };
  await Promise.all([figma.loadFontAsync(regular), figma.loadFontAsync(bold)]);
  const mono = { family: 'Roboto Mono', style: 'Regular' };
  try {
    await figma.loadFontAsync(mono);
    return { regular, bold, mono };
  } catch {
    return { regular, bold, mono: regular };
  }
}
