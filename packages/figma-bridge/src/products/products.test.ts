import { describe, expect, it } from 'vitest';

import { colorRoles } from '@cteic/tokens';

import { products } from './index.ts';

const HEX = /^#[0-9a-f]{6}$/i;
const themes = products.flatMap((product) =>
  product.themes.map((entry) => ({ product, ...entry }))
);

describe('product themes', () => {
  it('covers Foundry and the five products', () => {
    expect(products.map((product) => product.id)).toEqual([
      'foundry',
      'krang',
      'krang-desktop',
      'tonnta',
      'simply-fpl',
      'stackr',
    ]);
  });

  it.each(themes.map((entry) => [entry.theme.name, entry]))(
    '%s gives every role a hex colour',
    (_name, { theme }) => {
      for (const role of colorRoles) {
        expect(theme.colors[role]).toMatch(HEX);
      }
    }
  );

  it('keeps the colours copied from product code', () => {
    const [, krang] = products;
    const light = krang?.themes[0];
    expect(light?.theme.colors.primary).toBe('#2f5d50');
    expect(light?.sourcedRoles).toContain('primary');
    expect(light?.sourcedRoles).not.toContain('focus');
  });

  it('gives every product a light and a dark theme', () => {
    for (const product of products) {
      expect(product.themes.map(({ theme }) => theme.mode).sort()).toEqual(['dark', 'light']);
    }
  });

  it('picks readable text for a brand fill that came without one', () => {
    const krangDark = products[1]?.themes[1];
    expect(krangDark?.failures.filter((failure) => failure.foreground === 'onPrimary')).toEqual([]);
  });

  it('reports the Foundry defaults as passing', () => {
    expect(products[0]?.themes.flatMap(({ failures }) => failures)).toEqual([]);
  });
});
