import {
  fontSize,
  radius,
  space,
  type ColorRole,
  type ContrastFailure,
  type ThemeColors,
  type ThemeMode,
} from '@cteic/tokens';

import { componentSpecs, type ComponentSpec } from './components.ts';
import { products, type Product } from './products/index.ts';
import { BUNDLE_SCHEMA } from './schema.ts';

export { BUNDLE_SCHEMA };

export interface BundleTheme {
  /** `product/theme`, the group path of the theme's variables in Figma. */
  id: string;
  productId: string;
  productName: string;
  label: string;
  mode: ThemeMode;
  colors: ThemeColors;
  sourcedRoles: readonly ColorRole[];
  failures: readonly ContrastFailure[];
}

export interface Foundations {
  space: Readonly<Record<string, number>>;
  radius: Readonly<Record<string, number>>;
  fontSize: Readonly<Record<string, number>>;
}

/** Everything the Figma plugin needs to rebuild Foundry in a file. */
export interface Bundle {
  schema: typeof BUNDLE_SCHEMA;
  foundations: Foundations;
  themes: readonly BundleTheme[];
  components: readonly ComponentSpec[];
}

function themesOf(product: Product): BundleTheme[] {
  return product.themes.map(({ theme, sourcedRoles, failures }) => ({
    id: `${product.id}/${theme.name.replace(`${product.id}-`, '')}`,
    productId: product.id,
    productName: product.name,
    label: `${product.name} · ${theme.label}`,
    mode: theme.mode,
    colors: theme.colors,
    sourcedRoles,
    failures,
  }));
}

export function buildBundle(source: readonly Product[] = products): Bundle {
  return {
    schema: BUNDLE_SCHEMA,
    foundations: { space, radius, fontSize },
    themes: source.flatMap(themesOf),
    components: componentSpecs,
  };
}
