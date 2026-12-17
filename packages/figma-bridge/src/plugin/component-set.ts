import type { ComponentSpec } from '../components.ts';
import { markGenerated, type Kit } from './draw.ts';
import { combinations, variantName } from './variants.ts';

/** One drawn variant: its component, and the text nodes each text property drives. */
export interface Drawn {
  component: ComponentNode;
  texts: Readonly<Record<string, TextNode>>;
}

export type DrawVariant = (kit: Kit, combo: Readonly<Record<string, string>>) => Drawn;

interface SetRequest {
  spec: ComponentSpec;
  draw: DrawVariant;
  parent: BaseNode & ChildrenMixin;
}

function linkTexts(owner: ComponentNode | ComponentSetNode, spec: ComponentSpec, drawn: Drawn[]) {
  for (const [property, sample] of Object.entries(spec.text)) {
    const key = owner.addComponentProperty(property, 'TEXT', sample);
    for (const { texts } of drawn) {
      const node = texts[property];
      if (node !== undefined) {
        node.componentPropertyReferences = { characters: key };
      }
    }
  }
}

function arrange(set: ComponentSetNode) {
  set.layoutMode = 'HORIZONTAL';
  set.layoutWrap = 'WRAP';
  set.primaryAxisSizingMode = 'FIXED';
  set.counterAxisSizingMode = 'AUTO';
  set.resize(760, set.height);
  set.itemSpacing = 24;
  set.counterAxisSpacing = 24;
  for (const side of ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft'] as const) {
    set[side] = 24;
  }
}

/**
 * Draws a component with every variant, combines them into one set named like the code
 * component, and links its text properties. A component with no variants stays a single one.
 */
export function buildComponent(kit: Kit, { spec, draw, parent }: SetRequest): SceneNode {
  const drawn = combinations(spec.variants).map((combo) => {
    const result = draw(kit, combo);
    // Figma puts a new component on the page in view, and combineAsVariants needs it on the
    // parent's page.
    parent.appendChild(result.component);
    result.component.name = Object.keys(combo).length === 0 ? spec.name : variantName(combo);
    return result;
  });
  const [only] = drawn;
  const owner =
    drawn.length === 1 && only !== undefined && Object.keys(spec.variants).length === 0
      ? only.component
      : figma.combineAsVariants(
          drawn.map(({ component }) => component),
          parent
        );
  if (owner.type === 'COMPONENT') {
    parent.appendChild(owner);
  } else {
    arrange(owner);
  }
  owner.name = spec.name;
  owner.description = spec.description;
  linkTexts(owner, spec, drawn);
  markGenerated(owner, `component:${spec.name}`);
  return owner;
}
