import { parseHexAlpha } from '../contrast.ts';
import { fontSize, radius, space } from '../dimensions.ts';
import { duration, easing } from '../motion.ts';
import type { Theme } from '../theme.ts';
import { digitsLast, float, GENERATED_NOTE, hexByte, snakeCase, themeNames } from './naming.ts';

function constantName(name: string): string {
  return snakeCase(name).toUpperCase();
}

function module(name: string, lines: readonly string[]): string {
  return [`pub mod ${snakeCase(name)} {`, ...lines.map((line) => `    ${line}`), '}'].join('\n');
}

function floats(source: Readonly<Record<string, number>>): string[] {
  return Object.entries(source).map(
    ([name, value]) => `pub const ${constantName(digitsLast(name))}: f32 = ${float(value)};`
  );
}

function hasAlpha(hex: string): boolean {
  return parseHexAlpha(hex)[3] !== 255;
}

/** An opaque colour is an `Rgb`. A colour with alpha is an `Rgba`, so `Rgb` keeps its three fields. */
function colorConstant(role: string, hex: string): string {
  const [red, green, blue, alpha] = parseHexAlpha(hex).map((channel) => `0x${hexByte(channel)}`);
  const name = constantName(role);
  return hasAlpha(hex)
    ? `pub const ${name}: Rgba = Rgba(${String(red)}, ${String(green)}, ${String(blue)}, ${String(alpha)});`
    : `pub const ${name}: Rgb = Rgb(${String(red)}, ${String(green)}, ${String(blue)});`;
}

/** Imports only the structs a theme uses, so rustc reports no unused import. */
function structImport(hasRgb: boolean, hasRgba: boolean): string {
  if (hasRgb && hasRgba) {
    return 'use super::{Rgb, Rgba};';
  }
  return hasRgba ? 'use super::Rgba;' : 'use super::Rgb;';
}

function themeModule(identifier: string, colors: Readonly<Record<string, string>>): string {
  const hasTranslucent = Object.values(colors).some(hasAlpha);
  const hasOpaque = Object.values(colors).some((hex) => !hasAlpha(hex));
  return module(identifier, [
    structImport(hasOpaque || !hasTranslucent, hasTranslucent),
    ...Object.entries(colors).map(([role, hex]) => colorConstant(role, hex)),
  ]);
}

const RGBA_STRUCT = [
  '',
  '/// Red, green, blue and alpha, each from 0 to 255. The colour is not premultiplied.',
  '#[derive(Clone, Copy, Debug, PartialEq, Eq)]',
  'pub struct Rgba(pub u8, pub u8, pub u8, pub u8);',
];

/** Writes the tokens as a Rust module with no dependencies. An Iced app maps `Rgb` to its own colour. */
export function toRust(themes: readonly Theme[]): string {
  const modules = [
    module('space', floats(space)),
    module('radius', floats(radius)),
    module('font_size', floats(fontSize)),
    module(
      'duration_ms',
      Object.entries(duration).map(
        ([name, value]) => `pub const ${constantName(name)}: u32 = ${String(value)};`
      )
    ),
    module(
      'easing',
      Object.entries(easing).map(
        ([name, value]) =>
          `pub const ${constantName(name)}: [f32; 4] = [${value.map(float).join(', ')}];`
      )
    ),
    ...themeNames(themes, (name) => `theme_${snakeCase(name)}`).map(({ theme, identifier }) =>
      themeModule(identifier, theme.colors)
    ),
  ];
  const header = [
    `// ${GENERATED_NOTE}`,
    '',
    '/// Red, green and blue, each from 0 to 255.',
    '///',
    '/// An Iced app converts it to its own colour type with one impl:',
    '///',
    '/// ```ignore',
    '/// impl From<Rgb> for iced::Color {',
    '///     fn from(Rgb(r, g, b): Rgb) -> Self { iced::Color::from_rgb8(r, g, b) }',
    '/// }',
    '/// ```',
    '#[derive(Clone, Copy, Debug, PartialEq, Eq)]',
    'pub struct Rgb(pub u8, pub u8, pub u8);',
    ...(themes.some((theme) => Object.values(theme.colors).some(hasAlpha)) ? RGBA_STRUCT : []),
  ];
  return [...header, '', modules.join('\n\n'), ''].join('\n');
}
