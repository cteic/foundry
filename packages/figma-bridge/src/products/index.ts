import { auditTheme, defaultDarkTheme, defaultLightTheme } from '@cteic/tokens';

import type { Product } from './define.ts';
import { krangDesktop } from './krang-desktop.ts';
import { krang } from './krang.ts';
import { simplyFpl } from './simply-fpl.ts';
import { stackr } from './stackr.ts';
import { tonnta } from './tonnta.ts';

/** Foundry's own default pair, the base every product theme starts from. */
export const foundry: Product = {
  id: 'foundry',
  name: 'Foundry',
  repo: 'cteic/foundry',
  sourceFile: 'packages/tokens/src/presets.ts',
  themes: [defaultLightTheme, defaultDarkTheme].map((theme) => ({
    theme,
    sourcedRoles: [],
    failures: auditTheme(theme),
  })),
};

/** Every product whose themes the Figma file carries. Foundry comes first, as the default. */
export const products: readonly Product[] = [
  foundry,
  krang,
  krangDesktop,
  tonnta,
  simplyFpl,
  stackr,
];

export { defineProduct, type Product, type ProductTheme } from './define.ts';
