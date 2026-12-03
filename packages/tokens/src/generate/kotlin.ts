import { fontSize, radius, space } from '../dimensions.ts';
import { duration, easing } from '../motion.ts';
import type { Theme } from '../theme.ts';
import { camelCase, GENERATED_NOTE, pascalCase } from './naming.ts';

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
    ...themes.map((theme) =>
      group(
        pascalCase(theme.name),
        Object.entries(theme.colors).map(
          ([role, hex]) => `val ${camelCase(role)} = Color(0xFF${hex.slice(1).toUpperCase()})`
        )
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
