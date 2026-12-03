import type { Theme } from '../theme.ts';
import { toCss } from './css.ts';
import { toDesignTokensJson } from './design-tokens.ts';
import { toGo } from './go.ts';
import { toKotlin } from './kotlin.ts';
import { toRust } from './rust.ts';
import { toSwift } from './swift.ts';

export { toCss, type CssOptions } from './css.ts';
export { toDesignTokens, toDesignTokensJson } from './design-tokens.ts';
export { toGo, type GoOptions } from './go.ts';
export { toKotlin, type KotlinOptions } from './kotlin.ts';
export { toRust } from './rust.ts';
export { toSwift } from './swift.ts';

export const outputFormats = ['css', 'json', 'swift', 'kotlin', 'rust', 'go'] as const;

export type OutputFormat = (typeof outputFormats)[number];

/** Writes the themes and every other token in one format, with that format's default options. */
export function generate(format: OutputFormat, themes: readonly [Theme, ...Theme[]]): string {
  const writers: Record<OutputFormat, () => string> = {
    css: () => toCss(themes),
    json: () => toDesignTokensJson(themes),
    swift: () => toSwift(themes),
    kotlin: () => toKotlin(themes),
    rust: () => toRust(themes),
    go: () => toGo(themes),
  };
  return writers[format]();
}
