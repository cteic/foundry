import {
  colors,
  duration,
  fontFamily,
  fontSize,
  radius,
  space,
  type ColorTheme,
  type ThemeName,
} from '../tokens.js';

const ROOT_FONT_PX = 16;

/** The custom properties a theme block in styles.css must declare, in source order. */
export function themeCustomProperties(theme: ThemeName): Map<string, string> {
  return colorProperties(colors[theme]);
}

/** The custom properties that do not change with the theme, declared once on :root. */
export function sharedCustomProperties(): Map<string, string> {
  return new Map([
    ...prefixed('font', fontFamily, (value) => value),
    ...prefixed('font-size', fontSize, toRem),
    ...prefixed('space', space, toRem),
    ...prefixed('radius', radius, (px, name) => (name === 'full' ? `${String(px)}px` : toRem(px))),
    ['--cteic-duration', `${String(duration.base)}ms`],
    ['--cteic-duration-spin', `${String(duration.spin)}ms`],
  ]);
}

function colorProperties(theme: Readonly<ColorTheme>): Map<string, string> {
  return new Map(prefixed('color', theme, (value) => value));
}

function prefixed<Value>(
  group: string,
  scale: Readonly<Record<string, Value>>,
  format: (value: Value, name: string) => string
): [string, string][] {
  return Object.entries(scale).map(([name, value]) => [
    `--cteic-${group}-${toKebabCase(name)}`,
    format(value, name),
  ]);
}

function toRem(px: number): string {
  return `${String(px / ROOT_FONT_PX)}rem`;
}

function toKebabCase(name: string): string {
  return name.replaceAll(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}
