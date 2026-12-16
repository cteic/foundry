import { describe, expect, it } from 'vitest';

import { buildBundle } from './bundle.ts';

describe('buildBundle', () => {
  const bundle = buildBundle();

  it('names each theme product/theme, once', () => {
    const ids = bundle.themes.map((theme) => theme.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain('krang-desktop/dark');
    expect(ids).toContain('foundry/indigo-light');
    for (const id of ids) {
      expect(id).toMatch(/^[a-z-]+\/[a-z-]+$/);
    }
  });

  it('carries the size scales the CSS uses', () => {
    expect(bundle.foundations.space).toEqual({ xs: 4, sm: 8, md: 16, lg: 24, xl: 32 });
    expect(bundle.foundations.radius).toEqual({ sm: 6, md: 12, full: 999 });
  });

  it('lists atoms before molecules, with no organisms', () => {
    expect(bundle.components.map((spec) => `${spec.level}:${spec.name}`)).toEqual([
      'atom:Button',
      'atom:Badge',
      'atom:MonoValue',
      'molecule:Field',
      'molecule:Card',
    ]);
  });

  it('serialises to JSON and back unchanged', () => {
    expect(JSON.parse(JSON.stringify(bundle))).toEqual(bundle);
  });
});
