import { parseHexAlpha } from '../contrast.ts';
import { fontFamily, fontSize, radius, space } from '../dimensions.ts';
import { duration, easing } from '../motion.ts';
import type { Theme } from '../theme.ts';
import { hexByte } from './naming.ts';

interface Token {
  $type: string;
  $value: unknown;
}

type TokenGroup = Record<string, Token>;

function mapValues<Value>(
  source: Readonly<Record<string, Value>>,
  toToken: (value: Value) => Token
): TokenGroup {
  return Object.fromEntries(Object.entries(source).map(([name, value]) => [name, toToken(value)]));
}

function dimension(value: number): Token {
  return { $type: 'dimension', $value: { value, unit: 'px' } };
}

function unit(channel: number): number {
  return Math.round((channel / 255) * 10_000) / 10_000;
}

function color(hex: string): Token {
  const [red, green, blue, alpha] = parseHexAlpha(hex);
  const rgb = [red, green, blue];
  const fallback = hex.length === 7 ? hex : `#${rgb.map(hexByte).join('')}`;
  const opacity = alpha === 255 ? {} : { alpha: unit(alpha) };
  return {
    $type: 'color',
    $value: { colorSpace: 'srgb', components: rgb.map(unit), ...opacity, hex: fallback },
  };
}

function fontStack(stack: string): Token {
  const families = stack.split(',').map((family) => family.trim().replaceAll(/^'|'$/g, ''));
  return { $type: 'fontFamily', $value: families };
}

function groupName(name: string): string {
  if (name === '' || name.startsWith('$') || /[.{}]/.test(name)) {
    throw new Error(`Theme "${name}" cannot be used as a design-token group name`);
  }
  return name;
}

/** Builds the tokens in the W3C Design Tokens format, version 2025.10, for design tools. */
export function toDesignTokens(themes: readonly Theme[]) {
  return {
    color: Object.fromEntries(
      themes.map((theme) => [groupName(theme.name), mapValues(theme.colors, color)])
    ),
    space: mapValues(space, dimension),
    radius: mapValues(radius, dimension),
    fontSize: mapValues(fontSize, dimension),
    fontFamily: mapValues(fontFamily, fontStack),
    duration: mapValues(duration, (value) => ({
      $type: 'duration',
      $value: { value, unit: 'ms' },
    })),
    easing: mapValues(easing, (value) => ({ $type: 'cubicBezier', $value: [...value] })),
  };
}

export function toDesignTokensJson(themes: readonly Theme[]): string {
  return `${JSON.stringify(toDesignTokens(themes), null, 2)}\n`;
}
