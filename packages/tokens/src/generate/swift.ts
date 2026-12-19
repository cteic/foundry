import { parseHexAlpha } from '../contrast.ts';
import { fontSize, radius, space } from '../dimensions.ts';
import { duration, easing } from '../motion.ts';
import type { Theme } from '../theme.ts';
import { camelCase, digitsLast, float, GENERATED_NOTE, pascalCase, themeNames } from './naming.ts';

function group(name: string, lines: readonly string[]): string {
  return [
    `  public enum ${name} {`,
    ...lines.map((line) => `    public static let ${line}`),
    '  }',
  ].join('\n');
}

function numbers(source: Readonly<Record<string, number>>, type: string, divisor = 1): string[] {
  return Object.entries(source).map(
    ([name, value]) => `${camelCase(digitsLast(name))}: ${type} = ${float(value / divisor)}`
  );
}

function swiftColor(hex: string): string {
  const [red, green, blue, alpha] = parseHexAlpha(hex).map((channel) => (channel / 255).toFixed(4));
  const opacity = alpha === '1.0000' ? '' : `, opacity: ${String(alpha)}`;
  return `Color(red: ${String(red)}, green: ${String(green)}, blue: ${String(blue)}${opacity})`;
}

/** Writes the tokens as SwiftUI constants, for an iOS widget or a watchOS app. Durations are seconds. */
export function toSwift(themes: readonly Theme[]): string {
  const curves = Object.entries(easing).map(
    ([name, value]) => `${camelCase(name)}: [Double] = [${value.map(float).join(', ')}]`
  );
  const groups = [
    group('Space', numbers(space, 'CGFloat')),
    group('Radius', numbers(radius, 'CGFloat')),
    group('FontSize', numbers(fontSize, 'CGFloat')),
    group('Duration', numbers(duration, 'TimeInterval', 1000)),
    group('Easing', curves),
    ...themeNames(themes, (name) => `Theme${pascalCase(name)}`).map(({ theme, identifier }) =>
      group(
        identifier,
        Object.entries(theme.colors).map(([role, hex]) => `${camelCase(role)} = ${swiftColor(hex)}`)
      )
    ),
  ];
  return [
    `// ${GENERATED_NOTE}`,
    'import SwiftUI',
    '',
    'public enum CteicTokens {',
    groups.join('\n\n'),
    '}',
    '',
  ].join('\n');
}
