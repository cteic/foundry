import { describe, expect, it } from 'vitest';

import { defaultDarkTheme, defaultLightTheme, presetThemes } from '../presets.ts';
import { colorRoles } from '../roles.ts';
import {
  generate,
  outputFormats,
  toCss,
  toDesignTokens,
  toGo,
  toKotlin,
  toRust,
  toSwift,
} from './index.ts';
import { snakeCase } from './naming.ts';

const themes = [defaultLightTheme, defaultDarkTheme] as const;
const lightBg = defaultLightTheme.colors.bg;

describe('toCss', () => {
  const css = toCss(themes);

  it('applies the first theme by default', () => {
    expect(css).toMatch(new RegExp(`:root \\{[^}]*--cteic-color-bg: ${lightBg};`));
  });

  it('writes space and font sizes in rem, so they follow the reader text size', () => {
    expect(css).toContain('--cteic-space-md: 1rem;');
    expect(css).toContain('--cteic-font-size-sm: 0.875rem;');
  });

  it('follows the system dark setting only when the page sets no theme', () => {
    expect(css).toContain(
      '@media (prefers-color-scheme: dark) {\n  :root:not([data-cteic-theme]) {'
    );
  });

  it('lets a page force each theme by name', () => {
    expect(css).toContain("[data-cteic-theme='indigo-dark'] {\n  color-scheme: dark;");
    expect(css).toContain("[data-cteic-theme='indigo-light'] {");
  });

  it('escapes theme names within CSS attribute strings', () => {
    const named = { ...defaultLightTheme, name: "reader's\\page\nwhite\rline\fform" };

    expect(toCss([named])).toContain(
      "[data-cteic-theme='reader\\'s\\\\page\\a white\\d line\\c form'] {"
    );
  });

  it('rejects invalid prefixes and colour values rather than writing them as CSS', () => {
    expect(() => toCss(themes, { prefix: 'my app' })).toThrow('Invalid CSS custom property prefix');
    const invalid = {
      ...defaultLightTheme,
      colors: { ...defaultLightTheme.colors, onPrimary: 'currentColor' },
    };
    expect(() => toCss([invalid])).toThrow('Expected a hex colour');
  });

  it('uses the given prefix', () => {
    expect(toCss(themes, { prefix: 'app' })).toContain('--app-color-text-muted:');
  });

  it('adds no system dark block when the default theme is dark', () => {
    expect(toCss([defaultDarkTheme, defaultLightTheme])).not.toContain('prefers-color-scheme');
  });
});

describe('toDesignTokens', () => {
  const tokens = toDesignTokens(themes);

  it('writes a colour with its components and hex', () => {
    expect(tokens.color['indigo-light']?.onPrimary).toEqual({
      $type: 'color',
      $value: { colorSpace: 'srgb', components: [1, 1, 1], hex: '#ffffff' },
    });
  });

  it('expands shorthand hex values in the design-token fallback', () => {
    const shorthand = {
      ...defaultLightTheme,
      colors: { ...defaultLightTheme.colors, onPrimary: '#fff' },
    };

    expect(toDesignTokens([shorthand]).color['indigo-light']?.onPrimary).toEqual({
      $type: 'color',
      $value: { colorSpace: 'srgb', components: [1, 1, 1], hex: '#ffffff' },
    });
  });

  it.each(['', '$schema', 'brand.light', 'brand{light}'])(
    'rejects the theme name "%s", which design tools cannot read as a group',
    (name) => {
      expect(() => toDesignTokens([{ ...defaultLightTheme, name }])).toThrow(
        'cannot be used as a design-token group name'
      );
    }
  );

  it('writes sizes, durations, curves and font stacks in the W3C shapes', () => {
    expect(tokens.space.md).toEqual({ $type: 'dimension', $value: { value: 16, unit: 'px' } });
    expect(tokens.duration.press).toEqual({
      $type: 'duration',
      $value: { value: 160, unit: 'ms' },
    });
    expect(tokens.easing.out).toEqual({ $type: 'cubicBezier', $value: [0.23, 1, 0.32, 1] });
    expect(tokens.fontFamily.mono?.$value).toEqual([
      'ui-monospace',
      'SF Mono',
      'Menlo',
      'Consolas',
      'monospace',
    ]);
  });
});

describe('code generators', () => {
  it.each([
    [
      'swift',
      'public enum ThemeIndigoLight {',
      'public static let textMuted = Color(red: 0.3765, green: 0.3922, blue: 0.4235)',
    ],
    ['swift', 'public enum Duration {', 'public static let press: TimeInterval = 0.16'],
    ['kotlin', 'object ThemeIndigoDark {', 'val onPrimary = Color(0xFF111113)'],
    ['kotlin', 'object Space {', 'val md = 16.dp'],
    ['rust', 'pub mod theme_indigo_light {', 'pub const TEXT_MUTED: Rgb = Rgb(0x60, 0x64, 0x6c);'],
    ['rust', 'pub mod easing {', 'pub const IN_OUT: [f32; 4] = [0.77, 0.0, 0.175, 1.0];'],
  ] as const)('%s output has "%s" and the expected value', (format, heading, line) => {
    const output = generate(format, themes);

    expect(output).toContain(heading);
    expect(output).toContain(line);
  });

  it('lines up Go assignments the way gofmt does', () => {
    const output = generate('go', themes);

    expect(output).toContain('import "image/color"');
    expect(output).toMatch(
      /\tIndigoLightTextMuted += color\.RGBA\{R: 0x60, G: 0x64, B: 0x6c, A: 0xff\}\n/
    );
    expect(output).toMatch(/\tDurationMsPress += 160\n/);
    expect(output).toContain('\tIndigoLightSecondaryHover = color.RGBA{');
  });

  it('omits the Go colour import when no themes are supplied', () => {
    const output = toGo([]);

    expect(output).not.toContain('image/color');
    expect(output).toContain('EasingOut');
  });

  it('rejects Go theme names that collide or cannot start an exported identifier', () => {
    expect(() =>
      toGo([
        { ...defaultLightTheme, name: 'user-accent' },
        { ...defaultDarkTheme, name: 'user_accent' },
      ])
    ).toThrow('duplicate generated identifier');
    expect(() => toGo([{ ...defaultLightTheme, name: '2024-light' }])).toThrow(
      'cannot be written as an exported Go identifier'
    );
  });

  it('expands shorthand Kotlin colours into opaque eight-digit ARGB', () => {
    const shorthand = {
      ...defaultLightTheme,
      colors: { ...defaultLightTheme.colors, onPrimary: '#fff' },
    };

    expect(toKotlin([shorthand])).toContain('val onPrimary = Color(0xFFFFFFFF)');
  });

  it.each([
    [toSwift, 'public enum Space {', 'public enum ThemeSpace {'],
    [toKotlin, 'object Space {', 'object ThemeSpace {'],
    [toRust, 'pub mod space {', 'pub mod theme_space {'],
  ] as const)('uses separate names for themes and shared tokens', (generator, shared, theme) => {
    const output = generator([{ ...defaultLightTheme, name: 'space' }]);

    expect(output).toContain(shared);
    expect(output).toContain(theme);
    expect(() =>
      generator([
        { ...defaultLightTheme, name: 'user-accent' },
        { ...defaultDarkTheme, name: 'user_accent' },
      ])
    ).toThrow('duplicate generated identifier');
  });

  it('takes a package name for Kotlin and Go', () => {
    expect(toKotlin(themes, { packageName: 'com.example.ui' })).toContain(
      'package com.example.ui\n'
    );
    expect(toGo(themes, { packageName: 'ui' })).toContain('package ui\n');
  });

  it('rejects package names that cannot be emitted as source identifiers', () => {
    expect(() => toGo(themes, { packageName: 'not-a-package' })).toThrow('Invalid Go package name');
    expect(() => toKotlin(themes, { packageName: 'not a package' })).toThrow(
      'Invalid Kotlin package name'
    );
  });

  it.each(['func', 'type', '_'])('rejects the Go keyword "%s" as a package name', (name) => {
    expect(() => toGo(themes, { packageName: name })).toThrow('Invalid Go package name');
  });

  it.each(['com.example.object', 'fun', 'when.ui'])(
    'rejects the Kotlin package name "%s", which contains a hard keyword',
    (name) => {
      expect(() => toKotlin(themes, { packageName: name })).toThrow('Invalid Kotlin package name');
    }
  );

  it.each(outputFormats)('%s output is the same on every run and ends with a newline', (format) => {
    const output = generate(format, themes);

    expect(generate(format, themes)).toBe(output);
    expect(output.endsWith('\n')).toBe(true);
  });
});

describe('font sizes', () => {
  it.each([
    ['css', '--cteic-font-size-xs: 0.75rem;'],
    ['css', '--cteic-font-size-xl: 1.25rem;'],
    ['css', '--cteic-font-size-2xl: 1.5rem;'],
    ['css', '--cteic-font-size-3xl: 2rem;'],
    ['css', '--cteic-font-size-4xl: 2.5rem;'],
    ['swift', 'public static let xs: CGFloat = 12.0'],
    ['swift', 'public static let xl2: CGFloat = 24.0'],
    ['swift', 'public static let xl4: CGFloat = 40.0'],
    ['kotlin', 'val xl = 20.sp'],
    ['kotlin', 'val xl3 = 32.sp'],
    ['rust', 'pub const XL2: f32 = 24.0;'],
    ['rust', 'pub const XL4: f32 = 40.0;'],
    ['go', 'FontSize2xl'],
    ['go', 'FontSize4xl'],
  ] as const)('%s output has %s', (format, line) => {
    expect(generate(format, themes)).toContain(line);
  });

  it('starts no Swift, Kotlin or Rust name with a digit', () => {
    for (const format of ['swift', 'kotlin', 'rust'] as const) {
      expect(generate(format, themes)).not.toMatch(/\b(?:let|val|const) \d/);
    }
  });

  it('keeps the size names as they are in the design tokens', () => {
    expect(toDesignTokens(themes).fontSize['2xl']).toEqual({
      $type: 'dimension',
      $value: { value: 24, unit: 'px' },
    });
  });
});

describe('a colour with alpha', () => {
  const translucent = {
    ...defaultLightTheme,
    colors: { ...defaultLightTheme.colors, border: '#00000066' },
  };

  const opaque = { ...defaultLightTheme.colors, scrim: '#000000' };

  it.each([
    ['css', '--cteic-color-border: #00000066;'],
    ['swift', 'border = Color(red: 0.0000, green: 0.0000, blue: 0.0000, opacity: 0.4000)'],
    ['kotlin', 'val border = Color(0x66000000)'],
    ['rust', 'pub const BORDER: Rgba = Rgba(0x00, 0x00, 0x00, 0x66);'],
    ['go', 'IndigoLightBorder         = color.NRGBA{R: 0x00, G: 0x00, B: 0x00, A: 0x66}'],
  ] as const)('%s output keeps the alpha', (format, line) => {
    expect(generate(format, [translucent])).toContain(line);
  });

  it('writes the alpha next to an opaque hex in the design tokens', () => {
    expect(toDesignTokens([translucent]).color['indigo-light']?.border).toEqual({
      $type: 'color',
      $value: { colorSpace: 'srgb', components: [0, 0, 0], alpha: 0.4, hex: '#000000' },
    });
  });

  it('declares the Rust Rgba struct only when a theme needs it', () => {
    expect(toRust([translucent])).toContain('pub struct Rgba(pub u8, pub u8, pub u8, pub u8);');
    expect(toRust([translucent])).toContain('use super::{Rgb, Rgba};');
    expect(toRust([{ ...translucent, colors: opaque }])).not.toContain('Rgba');
  });

  it('imports only Rgba into a Rust theme whose colours all have alpha', () => {
    const colors = { ...defaultLightTheme.colors };
    const allTranslucent = Object.fromEntries(
      Object.keys(colors).map((role) => [role, '#00000066'])
    );
    const rust = toRust([{ ...defaultLightTheme, colors: { ...colors, ...allTranslucent } }]);

    expect(rust).toContain('use super::Rgba;');
    expect(rust).not.toContain('use super::{Rgb, Rgba};');
  });

  it('keeps the spelling of an opaque six-digit colour in the design tokens', () => {
    const upper = {
      ...defaultLightTheme,
      colors: { ...defaultLightTheme.colors, border: '#AABBCC' },
    };

    expect(toDesignTokens([upper]).color['indigo-light']?.border?.$value).toMatchObject({
      hex: '#AABBCC',
    });
  });

  it.each(['#0006', '#0000006', '#00000066ff'])('rejects %s', (value) => {
    const invalid = {
      ...defaultLightTheme,
      colors: { ...defaultLightTheme.colors, border: value },
    };

    expect(() => toCss([invalid])).toThrow('Expected a hex colour');
    expect(() => toRust([invalid])).toThrow('Expected a hex colour');
  });
});

describe('every colour role reaches every theme', () => {
  const rust = toRust(presetThemes);
  const tokens = toDesignTokens(presetThemes);

  it.each(
    presetThemes.flatMap((theme) =>
      [...new Set([...colorRoles, ...Object.keys(theme.colors)])].map(
        (role) => [theme.name, role] as const
      )
    )
  )('%s has %s in the Rust and design-token output', (name, role) => {
    const start = rust.indexOf(`pub mod theme_${snakeCase(name)} {`);
    const body = rust.slice(start, rust.indexOf('\n}', start));

    expect(start).toBeGreaterThan(-1);
    expect(body).toMatch(
      new RegExp(`pub const ${snakeCase(role).toUpperCase()}: Rgba? = Rgba?\\(0x[0-9a-f]{2}, `)
    );
    expect(tokens.color[name]?.[role]).toMatchObject({ $type: 'color' });
  });

  it('documents the one-line Iced conversion next to Rgb', () => {
    expect(rust).toContain('/// impl From<Rgb> for iced::Color {');
    expect(rust).toContain('Rgb(r, g, b): Rgb) -> Self { iced::Color::from_rgb8(r, g, b) }');
  });
});
