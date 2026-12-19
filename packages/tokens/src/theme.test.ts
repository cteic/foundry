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

describe('derived roles', () => {
  const indigo = { name: 'test', label: 'Test', neutral: 'slate', accent: 'indigo' } as const;
  const light = createTheme({ ...indigo, mode: 'light' }).colors;
  const dark = createTheme({ ...indigo, mode: 'dark' }).colors;

  it('gives the default light theme the colours of the design library', () => {
    expect(light).toMatchObject({
      accent: '#3e63dd',
      onAccent: '#ffffff',
      accentBg: '#e1e7f9',
      accentText: '#3b5ccb',
      link: '#3e63dd',
      textFaint: '#878a90',
      recess: '#f1f1f2',
      scrim: '#00000066',
    });
  });

  it('gives the default dark theme the colours of the design library', () => {
    expect(dark).toMatchObject({
      accent: '#9eb1ff',
      onAccent: dark.onPrimary,
      accentBg: '#303447',
      accentText: '#9eb1ff',
      link: '#9eb1ff',
      textFaint: '#686b6f',
      recess: '#0c0c0d',
      scrim: '#00000099',
    });
  });

  it('derives the accent family from a custom accent, and still passes the audit', () => {
    const theme = createTheme({ ...indigo, mode: 'light', overrides: { accent: '#ffc53d' } });

    expect(theme.colors.primary).toBe(light.primary);
    expect(theme.colors.link).toBe(light.link);
    expect(theme.colors.onAccent).toBe('#111111');
    expect(theme.colors.accentBg).toBe('#fcf4e2');
    expect(theme.colors.accentText).not.toBe('#ffc53d');
    expect(auditTheme(theme)).toEqual([]);
  });

  it('puts white on a dark custom accent', () => {
    const theme = createTheme({ ...indigo, mode: 'dark', overrides: { accent: '#5b21b6' } });

    expect(theme.colors.onAccent).toBe('#ffffff');
  });

  it('falls back to black on a mid-grey accent, where neither ink nor white reaches 4.5:1', () => {
    const theme = createTheme({ ...indigo, mode: 'light', overrides: { accent: '#777777' } });

    expect(theme.colors.onAccent).toBe('#000000');
    expect(auditTheme(theme)).toEqual([]);
  });

  it('rejects alpha digits in an override of any role but the scrim', () => {
    expect(() =>
      createTheme({ ...indigo, mode: 'light', overrides: { border: '#00000066' } })
    ).toThrow('overrides.border: only scrim takes alpha digits');
  });

  it('follows an overridden primary, so a brand colour reaches the accent and the link', () => {
    const theme = createTheme({
      ...indigo,
      mode: 'light',
      overrides: { primary: '#0f766e', primaryHover: '#115e59' },
    });

    expect(theme.colors.accent).toBe('#0f766e');
    expect(theme.colors.link).toBe('#0f766e');
    expect(auditTheme(theme)).toEqual([]);
  });

  it('keeps an override of a derived role as it is', () => {
    const overrides = { accentText: '#123456', recess: '#eeeeee', scrim: '#11223344' };
    const theme = createTheme({ ...indigo, mode: 'light', overrides });

    expect(theme.colors).toMatchObject(overrides);
    expect(Object.keys(theme.colors)).toEqual([...colorRoles]);
  });

  it('lightens the recess when the page is already near black', () => {
    const theme = createTheme({ ...indigo, mode: 'dark', overrides: { bg: '#000000' } });

    expect(theme.colors.recess).toBe('#0a0a0a');
  });

  it('gives up the recess before muted text drops under 4.5:1 on it', () => {
    const theme = createTheme({ ...indigo, mode: 'light', overrides: { textMuted: '#727272' } });

    expect(theme.colors.recess).not.toBe(light.recess);
    expect(auditTheme(theme).filter((failure) => failure.background === 'recess')).toEqual([]);
  });

  it('audits faint text at 3:1', () => {
    const theme = createTheme({ ...indigo, mode: 'light', overrides: { textFaint: '#c0c0c0' } });

    expect(auditTheme(theme)).toMatchObject([
      { foreground: 'textFaint', background: 'bg', required: 3 },
      { foreground: 'textFaint', background: 'surface', required: 3 },
    ]);
  });
});
