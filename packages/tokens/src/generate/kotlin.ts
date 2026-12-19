import { parseHexAlpha } from '../contrast.ts';
import { fontSize, radius, space } from '../dimensions.ts';
import { duration, easing } from '../motion.ts';
import type { Theme } from '../theme.ts';
import {
  camelCase,
  digitsLast,
  GENERATED_NOTE,
  hexByte,
  pascalCase,
  themeNames,
} from './naming.ts';

export interface KotlinOptions {
  packageName?: string | undefined;
}

const HARD_KEYWORDS = new Set([
  'as',
  'break',
  'class',
  'continue',
  'do',
  'else',
  'false',
  'for',
  'fun',
  'if',
  'in',
  'interface',
  'is',
  'null',
  'object',
  'package',
  'return',
  'super',
  'this',
  'throw',
  'true',
  'try',
  'typealias',
  'typeof',
  'val',
  'var',
  'when',
  'while',
]);

function isPackageName(name: string): boolean {
  return name
    .split('.')
    .every((part) => /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(part) && !HARD_KEYWORDS.has(part));
}

function group(name: string, lines: readonly string[]): string {
  return [`    object ${name} {`, ...lines.map((line) => `        ${line}`), '    }'].join('\n');
}

function units(source: Readonly<Record<string, number>>, unit: string): string[] {
  return Object.entries(source).map(
    ([name, value]) => `val ${camelCase(digitsLast(name))} = ${String(value)}.${unit}`
  );
}

/** Writes the tokens as Jetpack Compose constants, for an Android widget or a Wear OS app. */
export function toKotlin(
  themes: readonly Theme[],
  { packageName = 'ie.cteic.tokens' }: KotlinOptions = {}
): string {
  if (!isPackageName(packageName)) {
    throw new Error('Invalid Kotlin package name');
  }
  const groups = [
    group('Space', units(space, 'dp')),
    group('Radius', units(radius, 'dp')),
    group('FontSize', units(fontSize, 'sp')),
    group(
      'DurationMs',
      Object.entries(duration).map(
        ([name, value]) => `const val ${camelCase(name)} = ${String(value)}`
      )
    ),
    group(
      'Easing',
      Object.entries(easing).map(
        ([name, value]) =>
          `val ${camelCase(name)} = floatArrayOf(${value.map((part) => `${String(part)}f`).join(', ')})`
      )
    ),
    ...themeNames(themes, (name) => `Theme${pascalCase(name)}`).map(({ theme, identifier }) =>
      group(
        identifier,
        Object.entries(theme.colors).map(([role, hex]) => {
          const [red, green, blue, alpha] = parseHexAlpha(hex);
          const argb = [alpha, red, green, blue].map(hexByte).join('').toUpperCase();
          return `val ${camelCase(role)} = Color(0x${argb})`;
        })
      )
    ),
  ];
  const imports = ['graphics.Color', 'unit.dp', 'unit.sp'].map(
    (path) => `import androidx.compose.ui.${path}`
  );
  return [
    `// ${GENERATED_NOTE}`,
    `package ${packageName}`,
    '',
    ...imports,
    '',
    'object CteicTokens {',
    groups.join('\n\n'),
    '}',
    '',
  ].join('\n');
}
