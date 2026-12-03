import { parseHex } from '../contrast.ts';
import { fontSize, radius, space } from '../dimensions.ts';
import { duration, easing } from '../motion.ts';
import type { Theme } from '../theme.ts';
import { camelCase, GENERATED_NOTE, hexByte, pascalCase, themeNames } from './naming.ts';

export interface KotlinOptions {
  packageName?: string | undefined;
}

function group(name: string, lines: readonly string[]): string {
  return [`    object ${name} {`, ...lines.map((line) => `        ${line}`), '    }'].join('\n');
}

function units(source: Readonly<Record<string, number>>, unit: string): string[] {
  return Object.entries(source).map(
    ([name, value]) => `val ${camelCase(name)} = ${String(value)}.${unit}`
  );
}

/** Writes the tokens as Jetpack Compose constants, for an Android widget or a Wear OS app. */
export function toKotlin(
  themes: readonly Theme[],
  { packageName = 'ie.cteic.tokens' }: KotlinOptions = {}
): string {
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*(?:\.[a-zA-Z_][a-zA-Z0-9_]*)*$/.test(packageName)) {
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
          const rgb = parseHex(hex).map(hexByte).join('').toUpperCase();
          return `val ${camelCase(role)} = Color(0xFF${rgb})`;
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
