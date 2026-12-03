import { describe, expect, it } from 'vitest';

import { presetThemes } from './presets.ts';
import { colorRoles } from './roles.ts';
import { accentScaleNames, getScale, neutralScaleNames, step } from './scales.ts';
import { auditTheme, createTheme, themeSwatch } from './theme.ts';

const modes = ['light', 'dark'] as const;

describe('preset themes', () => {
  it.each(presetThemes.map((theme) => [theme.name, theme] as const))(
    '%s meets WCAG AA on every pair',
    (_name, theme) => {
      expect(auditTheme(theme)).toEqual([]);
    }
  );

  it('gives every theme a unique name and every colour role', () => {
    const names = presetThemes.map((theme) => theme.name);

    expect(new Set(names).size).toBe(names.length);
    for (const theme of presetThemes) {
      expect(Object.keys(theme.colors).sort()).toEqual([...colorRoles].sort());
    }
  });
});

describe('createTheme', () => {
  const combinations = neutralScaleNames.flatMap((neutral) =>
    accentScaleNames.flatMap((accent) => modes.map((mode) => [neutral, accent, mode] as const))
  );

  it.each(combinations)('meets WCAG AA for %s with %s in %s mode', (neutral, accent, mode) => {
    const theme = createTheme({ name: 'test', label: 'Test', mode, neutral, accent });

    expect(auditTheme(theme)).toEqual([]);
  });

  it('follows the Radix step for each job', () => {
    const { colors } = createTheme({
      name: 'test',
      label: 'Test',
      mode: 'light',
      neutral: 'slate',
      accent: 'indigo',
    });
    const slate = getScale('slate', 'light');
    const indigo = getScale('indigo', 'light');

    expect(colors.bg).toBe(step(slate, 1));
    expect(colors.surface).toBe(step(slate, 2));
    expect(colors.border).toBe(step(slate, 6));
    expect(colors.text).toBe(step(slate, 12));
    expect(colors.primary).toBe(step(indigo, 9));
    expect(colors.primaryHover).toBe(step(indigo, 10));
    expect(colors.onPrimary).toBe('#ffffff');
  });

  it('puts dark text on a bright accent', () => {
    const { colors } = createTheme({
      name: 'test',
      label: 'Test',
      mode: 'light',
      neutral: 'sand',
      accent: 'amber',
    });

    expect(colors.primary).toBe(step(getScale('amber', 'light'), 9));
    expect(colors.onPrimary).toBe(step(getScale('sand', 'dark'), 1));
  });

  it('reports an override that breaks contrast', () => {
    const theme = createTheme({
      name: 'test',
      label: 'Test',
      mode: 'light',
      neutral: 'slate',
      accent: 'indigo',
      overrides: { textMuted: '#c0c0c0' },
    });

    expect(auditTheme(theme).map((failure) => failure.foreground)).toEqual([
      'textMuted',
      'textMuted',
    ]);
  });

  it('shows a theme as its page, surface and primary colours', () => {
    const theme = createTheme({
      name: 'test',
      label: 'Test',
      mode: 'dark',
      neutral: 'slate',
      accent: 'indigo',
    });

    expect(themeSwatch(theme)).toEqual([
      theme.colors.bg,
      theme.colors.surface,
      theme.colors.primary,
    ]);
  });
});
