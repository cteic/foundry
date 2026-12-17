import { createAnimations } from '@tamagui/animations-css';
import { expect, it } from 'vitest';

import { auditTheme, createTheme, presetThemes } from '@cteic/tokens';

import { createUiConfig } from './config.js';

const config = createUiConfig({ animations: createAnimations({}) });

it('defines the same colour roles in the light and dark themes', () => {
  expect(Object.keys(config.themes.dark).sort()).toEqual(Object.keys(config.themes.light).sort());
});

it('keeps colour roles out of the static tokens, so a theme change reaches every component', () => {
  const colorTokens = Object.keys(config.tokens.color);
  const themeRoles = new Set(Object.keys(config.themes.light));

  expect(colorTokens.filter((name) => themeRoles.has(name.replace(/^\$/, '')))).toEqual([]);
});

it('makes the default control at least 44 pixels tall and the small one at least 24', () => {
  expect(config.tokens.size.controlMd.val).toBeGreaterThanOrEqual(44);
  expect(config.tokens.size.controlSm.val).toBeGreaterThanOrEqual(24);
});

it('defines a media query for people who ask for less motion', () => {
  expect(config.media.reduceMotion).toEqual({ prefersReducedMotion: 'reduce' });
});

function hasVal(value: unknown): value is { val: unknown } {
  return typeof value === 'object' && value !== null && 'val' in value;
}

/** Reads a Tamagui theme back to plain hex values, keyed by colour role. */
function plainColors(theme: unknown): Record<string, unknown> {
  if (typeof theme !== 'object' || theme === null) {
    return {};
  }
  return Object.fromEntries(
    Object.entries(theme).map(([role, value]) => [role, hasVal(value) ? value.val : value])
  );
}

it('ships every built-in theme by name, plus the default pair as light and dark', () => {
  const themes: Record<string, unknown> = config.themes;

  for (const theme of presetThemes) {
    expect(plainColors(themes[theme.name])).toEqual(theme.colors);
  }
  expect(plainColors(themes.light)).toEqual(plainColors(themes['indigo-light']));
  expect(plainColors(themes.dark)).toEqual(plainColors(themes['indigo-dark']));
});

it('meets WCAG AA in every theme it ships', () => {
  for (const theme of presetThemes) {
    expect(auditTheme(theme)).toEqual([]);
  }
});

it('takes a brand pair for light and dark', () => {
  const light = createTheme({
    name: 'brand-light',
    label: 'Brand light',
    mode: 'light',
    neutral: 'sage',
    accent: 'jade',
  });
  const dark = createTheme({
    name: 'brand-dark',
    label: 'Brand dark',
    mode: 'dark',
    neutral: 'sage',
    accent: 'jade',
  });
  const branded = createUiConfig({ animations: createAnimations({}), themes: { light, dark } });

  expect(plainColors(branded.themes.light)).toEqual(light.colors);
  expect(plainColors(branded.themes.dark)).toEqual(dark.colors);
});

it('uses CSS font stacks on the web', () => {
  expect(config.fonts.body.family).toContain('system-ui');
  expect(config.fonts.mono.family).toContain('monospace');
});
