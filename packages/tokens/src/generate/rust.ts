import { parseHex } from '../contrast.ts';
import { fontSize, radius, space } from '../dimensions.ts';
import { duration, easing } from '../motion.ts';
import type { Theme } from '../theme.ts';
import { float, GENERATED_NOTE, hexByte, snakeCase, themeNames } from './naming.ts';

function constantName(name: string): string {
  return snakeCase(name).toUpperCase();
}

function module(name: string, lines: readonly string[]): string {
  return [`pub mod ${snakeCase(name)} {`, ...lines.map((line) => `    ${line}`), '}'].join('\n');
}

function floats(source: Readonly<Record<string, number>>): string[] {
  return Object.entries(source).map(
    ([name, value]) => `pub const ${constantName(name)}: f32 = ${float(value)};`
  );
}

function rgb(hex: string): string {
  return `Rgb(${parseHex(hex)
    .map((channel) => `0x${hexByte(channel)}`)
    .join(', ')})`;
}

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
      module(identifier, [
        'use super::Rgb;',
        ...Object.entries(theme.colors).map(
          ([role, hex]) => `pub const ${constantName(role)}: Rgb = ${rgb(hex)};`
        ),
      ])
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
  ];
  return [...header, '', modules.join('\n\n'), ''].join('\n');
}
