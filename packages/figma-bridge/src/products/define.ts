import {
  auditTheme,
  colorRoles,
  createTheme,
  firstReadable,
  TEXT_CONTRAST,
  type ColorRole,
  type ContrastFailure,
  type Theme,
  type ThemeColors,
  type ThemeOptions,
} from '@cteic/tokens';

/** A theme as a product's own code defines it, mapped onto Foundry's colour roles. */
export interface ProductThemeSource extends Omit<ThemeOptions, 'overrides'> {
  /** Colours copied from the product's code. Foundry derives every other role. */
  source: Partial<ThemeColors>;
}

export interface ProductTheme {
  theme: Theme;
  /** Roles whose colour came from the product's code, not from Foundry. */
  sourcedRoles: readonly ColorRole[];
  failures: readonly ContrastFailure[];
}

export interface ProductDefinition {
  /** Kebab-case id, used in Figma variable names. */
  id: string;
  name: string;
  repo: string;
  /** The file in the product's repo the colours were copied from. */
  sourceFile: string;
  themes: readonly ProductThemeSource[];
}

export interface Product extends Omit<ProductDefinition, 'themes'> {
  themes: readonly ProductTheme[];
}

const WHITE = '#ffffff';

/**
 * A product often sets a brand fill but not the text on it. Foundry's derived text colour was
 * chosen for a different fill, so pick white or the theme's ink, whichever reads on the brand.
 */
function readableOnPrimary(source: Partial<ThemeColors>, derived: ThemeColors): string | undefined {
  if (source.primary === undefined || source.onPrimary !== undefined) {
    return source.onPrimary;
  }
  const fills = [source.primary, source.primaryHover ?? derived.primaryHover];
  return firstReadable([WHITE, source.text ?? derived.text, derived.bg], fills, TEXT_CONTRAST);
}

function buildTheme(definition: ProductDefinition, source: ProductThemeSource): ProductTheme {
  const { source: sourced, ...options } = source;
  const name = `${definition.id}-${source.name}`;
  const derived = createTheme({ ...options, name }).colors;
  const onPrimary = readableOnPrimary(sourced, derived);
  const overrides = onPrimary === undefined ? sourced : { ...sourced, onPrimary };
  const theme = createTheme({ ...options, name, overrides });
  const sourcedRoles = colorRoles.filter((role) => sourced[role] !== undefined);
  return { theme, sourcedRoles, failures: auditTheme(theme) };
}

/** Turns a product's copied colours into full Foundry themes, each with its contrast audit. */
export function defineProduct(definition: ProductDefinition): Product {
  return {
    ...definition,
    themes: definition.themes.map((source) => buildTheme(definition, source)),
  };
}
