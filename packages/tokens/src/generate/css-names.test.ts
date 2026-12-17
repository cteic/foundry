import { describe, expect, it } from 'vitest';

import { defaultDarkTheme, defaultLightTheme } from '../presets.ts';
import { colorRoles } from '../roles.ts';
import { toCss } from './css.ts';
import { kebabCase } from './naming.ts';

const themes = [defaultLightTheme, defaultDarkTheme] as const;

/** The names the Figma library sets as each variable's web code syntax. */
const figmaNames = [
  ...colorRoles.map((role) => `--cteic-color-${kebabCase(role)}`),
  ...['xs', 'sm', 'md', 'lg', 'xl'].map((step) => `--cteic-space-${step}`),
  ...['sm', 'md', 'full'].map((step) => `--cteic-radius-${step}`),
  ...['sm', 'md', 'lg'].map((step) => `--cteic-font-size-${step}`),
  '--cteic-font-mono',
  '--cteic-font-body',
  '--cteic-radius-control',
  '--cteic-radius-card',
];

function declaredNames(css: string): Set<string> {
  return new Set(Array.from(css.matchAll(/(--[a-z0-9-]+):/g), (match) => match[1] ?? ''));
}

describe('toCss names for the Figma library', () => {
  it('declares every name the Figma variables use, with semanticNames on', () => {
    const declared = declaredNames(toCss(themes, { semanticNames: true }));

    expect(figmaNames.filter((name) => !declared.has(name))).toEqual([]);
  });

  it('points each semantic name at a scale step', () => {
    const css = toCss(themes, { semanticNames: true });

    expect(css).toContain('--cteic-font-body: var(--cteic-font-sans);');
    expect(css).toContain('--cteic-radius-control: var(--cteic-radius-md);');
    expect(css).toContain('--cteic-radius-card: var(--cteic-radius-md);');
  });

  it('keeps the 1.x output unchanged by default', () => {
    const css = toCss(themes);

    expect(css).toBe(toCss(themes, { semanticNames: false }));
    expect(css).not.toContain('--cteic-font-body');
    expect(css).toContain('--cteic-font-sans:');
  });

  it('uses the given prefix for the semantic names', () => {
    expect(toCss(themes, { prefix: 'app', semanticNames: true })).toContain(
      '--app-radius-card: var(--app-radius-md);'
    );
  });
});
