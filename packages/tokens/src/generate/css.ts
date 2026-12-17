import { parseHex } from '../contrast.ts';
import { fontFamily, fontSize, radius, space } from '../dimensions.ts';
import { duration, easing } from '../motion.ts';
import type { Theme } from '../theme.ts';
import { GENERATED_NOTE, kebabCase } from './naming.ts';

export interface CssOptions {
  /** The custom property prefix. `cteic` gives `--cteic-color-bg`. */
  prefix?: string | undefined;
  /**
   * Also writes the role names the Figma library uses: `--cteic-font-body`,
   * `--cteic-radius-control` and `--cteic-radius-card`. Each points at a scale step with `var()`.
   */
  semanticNames?: boolean | undefined;
}

/** Each semantic name and the scale step it stands for. */
const cssSemanticNames = {
  'font-body': 'font-sans',
  'radius-control': 'radius-md',
  'radius-card': 'radius-md',
} as const;

type Declaration = readonly [name: string, value: string];

function rem(pixels: number): string {
  return `${String(pixels / 16)}rem`;
}

function block(selector: string, declarations: readonly Declaration[], indent = ''): string {
  const lines = declarations.map(([name, value]) => `${indent}  ${name}: ${value};`);
  return [`${indent}${selector} {`, ...lines, `${indent}}`].join('\n');
}

function semanticDeclarations(prefix: string): Declaration[] {
  return Object.entries(cssSemanticNames).map(([name, step]): Declaration => [
    `--${prefix}-${name}`,
    `var(--${prefix}-${step})`,
  ]);
}

function sharedDeclarations(prefix: string): Declaration[] {
  const named = (group: string, name: string) => `--${prefix}-${group}-${kebabCase(name)}`;
  return [
    ...Object.entries(space).map(([name, value]): Declaration => [
      named('space', name),
      rem(value),
    ]),
    ...Object.entries(radius).map(([name, value]): Declaration => [
      named('radius', name),
      `${String(value)}px`,
    ]),
    ...Object.entries(fontSize).map(([name, value]): Declaration => [
      named('font-size', name),
      rem(value),
    ]),
    ...Object.entries(fontFamily).map(([name, value]): Declaration => [named('font', name), value]),
    ...Object.entries(easing).map(([name, value]): Declaration => [
      named('ease', name),
      `cubic-bezier(${value.join(', ')})`,
    ]),
    ...Object.entries(duration).map(([name, value]): Declaration => [
      named('duration', name),
      `${String(value)}ms`,
    ]),
  ];
}

/** A CSS string escape consumes its following space, so there is no ambiguity after a hex digit. */
function escapeThemeName(name: string): string {
  return Array.from(name, (character) => {
    const code = character.codePointAt(0) ?? 0;
    if (code === 0) return '\uFFFD';
    if (code < 32 || code === 127) return `\\${code.toString(16)} `;
    return character === "'" || character === '\\' ? `\\${character}` : character;
  }).join('');
}

function cssColorScheme(value: unknown): 'light' | 'dark' {
  if (value !== 'light' && value !== 'dark') throw new Error('Invalid CSS colour scheme');
  return value;
}

function themeDeclarations(theme: Theme, prefix: string): Declaration[] {
  return [
    ['color-scheme', cssColorScheme(theme.mode)],
    ...Object.entries(theme.colors).map(([role, value]): Declaration => {
      parseHex(value);
      return [`--${prefix}-color-${kebabCase(role)}`, value];
    }),
  ];
}

/**
 * Writes the tokens as CSS custom properties. Space and font sizes are in rem, so they follow the
 * reader's text size. The first theme applies by default. The first dark theme applies when the
 * system asks for dark and the page sets no theme. `data-<prefix>-theme="<name>"` forces a theme.
 */
export function toCss(
  themes: readonly [Theme, ...Theme[]],
  { prefix = 'cteic', semanticNames = false }: CssOptions = {}
): string {
  if (!/^[a-zA-Z0-9_-]+$/.test(prefix)) throw new Error('Invalid CSS custom property prefix');
  const [first] = themes;
  const systemDark =
    first.mode === 'light' ? themes.find((theme) => theme.mode === 'dark') : undefined;
  const attribute = `data-${prefix}-theme`;
  const blocks = [
    `/* ${GENERATED_NOTE} */`,
    block(':root', [
      ...sharedDeclarations(prefix),
      ...(semanticNames ? semanticDeclarations(prefix) : []),
      ...themeDeclarations(first, prefix),
    ]),
  ];
  if (systemDark !== undefined) {
    const inner = block(`:root:not([${attribute}])`, themeDeclarations(systemDark, prefix), '  ');
    blocks.push(`@media (prefers-color-scheme: dark) {\n${inner}\n}`);
  }
  for (const theme of themes) {
    blocks.push(
      block(`[${attribute}='${escapeThemeName(theme.name)}']`, themeDeclarations(theme, prefix))
    );
  }
  return `${blocks.join('\n\n')}\n`;
}
