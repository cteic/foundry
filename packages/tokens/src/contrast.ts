/** WCAG 2 contrast maths on hex colours. */

const HEX_PATTERN = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

export type Rgb = readonly [red: number, green: number, blue: number];

/** Reads `#rgb` or `#rrggbb` into three channels from 0 to 255. Throws on anything else. */
export function parseHex(hex: string): Rgb {
  if (!HEX_PATTERN.test(hex)) {
    throw new Error(`Expected a hex colour such as #1a2b3c, got "${hex}"`);
  }
  const digits = hex.length === 4 ? hex.slice(1).replaceAll(/./g, '$&$&') : hex.slice(1);
  const value = Number.parseInt(digits, 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

const HEX_ALPHA_PATTERN = /^#[0-9a-f]{8}$/i;

export type Rgba = readonly [red: number, green: number, blue: number, alpha: number];

/**
 * Reads `#rgb`, `#rrggbb` or `#rrggbbaa` into four channels from 0 to 255. A colour with no alpha
 * digits is opaque, so its alpha is 255. Throws on anything else.
 */
export function parseHexAlpha(hex: string): Rgba {
  if (!HEX_ALPHA_PATTERN.test(hex)) {
    return [...parseHex(hex), 255];
  }
  return [...parseHex(hex.slice(0, 7)), Number.parseInt(hex.slice(7), 16)];
}

function linearChannel(channel: number): number {
  const scaled = channel / 255;
  return scaled <= 0.03928 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(hex: string): number {
  const [red, green, blue] = parseHex(hex);
  return 0.2126 * linearChannel(red) + 0.7152 * linearChannel(green) + 0.0722 * linearChannel(blue);
}

/** The WCAG contrast ratio of two colours, from 1 (identical) to 21 (black on white). */
export function contrastRatio(first: string, second: string): number {
  const lighter = Math.max(relativeLuminance(first), relativeLuminance(second));
  const darker = Math.min(relativeLuminance(first), relativeLuminance(second));
  return (lighter + 0.05) / (darker + 0.05);
}

/** WCAG AA for body text. */
export const TEXT_CONTRAST = 4.5;

/** WCAG AA for the boundary of a control and for a focus ring. */
export const UI_CONTRAST = 3;

function lowestContrast(color: string, backgrounds: readonly string[]): number {
  return Math.min(...backgrounds.map((background) => contrastRatio(color, background)));
}

/**
 * Returns the first candidate that reaches `minimum` contrast on every background. When none
 * does, returns the candidate with the best worst-case contrast, so the caller can audit it.
 */
export function firstReadable(
  candidates: readonly [string, ...string[]],
  backgrounds: readonly string[],
  minimum: number
): string {
  const passing = candidates.find((candidate) => lowestContrast(candidate, backgrounds) >= minimum);
  if (passing !== undefined) {
    return passing;
  }
  return candidates.reduce((best, candidate) =>
    lowestContrast(candidate, backgrounds) > lowestContrast(best, backgrounds) ? candidate : best
  );
}
