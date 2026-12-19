import { colorRoles, type ColorRole } from './roles.ts';
import {
  accentScaleNames,
  neutralScaleNames,
  type AccentScaleName,
  type NeutralScaleName,
  type ThemeMode,
} from './scales.ts';
import type { ThemeOptions } from './theme.ts';

const HEX_PATTERN = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
/** Only `scrim` sits over other content, so only it takes alpha digits. */
const HEX_ALPHA_PATTERN = /^#[0-9a-f]{8}$/i;
const themeModes = ['light', 'dark'] as const;
const toneKeys = ['danger', 'success', 'warning', 'info'] as const;
const optionKeys = ['name', 'label', 'mode', 'neutral', 'accent', ...toneKeys, 'overrides'];

export type ThemeFileResult =
  { ok: true; themes: [ThemeOptions, ...ThemeOptions[]] } | { ok: false; errors: string[] };

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isOneOf<Value extends string>(choices: readonly Value[], value: unknown): value is Value {
  return choices.some((choice) => choice === value);
}

function isColorRole(value: string): value is ColorRole {
  return isOneOf(colorRoles, value);
}

function describe(value: unknown): string {
  return value === undefined ? 'nothing' : JSON.stringify(value);
}

/** One theme entry, where it sits in the file, and the list its errors go to. */
interface Reader {
  entry: Readonly<Record<string, unknown>>;
  path: string;
  errors: string[];
}

function readChoice<Value extends string>(
  { entry, path, errors }: Reader,
  key: string,
  choices: readonly Value[]
): Value | undefined {
  const value = entry[key];
  if (isOneOf(choices, value)) {
    return value;
  }
  errors.push(`${path}.${key}: expected one of ${choices.join(', ')}, got ${describe(value)}`);
  return undefined;
}

function readText({ entry, path, errors }: Reader, key: string): string | undefined {
  const value = entry[key];
  if (typeof value === 'string' && value.trim() !== '') {
    return value;
  }
  errors.push(`${path}.${key}: expected a non-empty string, got ${describe(value)}`);
  return undefined;
}

function readOverrides({ entry, path, errors }: Reader) {
  const value = entry.overrides;
  if (value === undefined) {
    return undefined;
  }
  if (!isRecord(value)) {
    errors.push(`${path}.overrides: expected an object of role to hex colour`);
    return undefined;
  }
  const overrides: Partial<Record<ColorRole, string>> = {};
  for (const [role, hex] of Object.entries(value)) {
    if (!isColorRole(role)) {
      errors.push(`${path}.overrides.${role}: unknown role. Roles: ${colorRoles.join(', ')}`);
    } else if (role === 'scrim' && typeof hex === 'string' && HEX_ALPHA_PATTERN.test(hex)) {
      overrides[role] = hex;
    } else if (typeof hex !== 'string' || !HEX_PATTERN.test(hex)) {
      errors.push(`${path}.overrides.${role}: expected a hex colour such as #1a2b3c`);
    } else {
      overrides[role] = hex;
    }
  }
  return overrides;
}

function readTones(reader: Reader) {
  const tones: Partial<Record<(typeof toneKeys)[number], AccentScaleName>> = {};
  for (const key of toneKeys) {
    const value =
      reader.entry[key] === undefined ? undefined : readChoice(reader, key, accentScaleNames);
    if (value !== undefined) {
      tones[key] = value;
    }
  }
  return tones;
}

function readTheme(entry: unknown, path: string, errors: string[]): ThemeOptions | undefined {
  if (!isRecord(entry)) {
    errors.push(`${path}: expected an object with name, label, mode, neutral and accent`);
    return undefined;
  }
  const reader: Reader = { entry, path, errors };
  const before = errors.length;
  for (const key of Object.keys(entry)) {
    if (!optionKeys.includes(key)) {
      errors.push(`${path}.${key}: unknown option. Options: ${optionKeys.join(', ')}`);
    }
  }
  const name = readText(reader, 'name');
  const label = readText(reader, 'label');
  const mode: ThemeMode | undefined = readChoice(reader, 'mode', themeModes);
  const neutral: NeutralScaleName | undefined = readChoice(reader, 'neutral', neutralScaleNames);
  const accent = readChoice(reader, 'accent', accentScaleNames);
  const tones = readTones(reader);
  const overrides = readOverrides(reader);
  if (
    errors.length > before ||
    name === undefined ||
    label === undefined ||
    mode === undefined ||
    neutral === undefined ||
    accent === undefined
  ) {
    return undefined;
  }
  return { name, label, mode, neutral, accent, ...tones, overrides };
}

/** Checks parsed JSON from a `--themes` file: a non-empty array of `createTheme` options. */
export function parseThemeFile(json: unknown): ThemeFileResult {
  if (!Array.isArray(json) || json.length === 0) {
    return { ok: false, errors: ['Expected a non-empty JSON array of theme options'] };
  }
  const errors: string[] = [];
  const namePaths = new Map<string, string>();
  const themes = json.flatMap((entry: unknown, index) => {
    const path = `[${String(index)}]`;
    const theme = readTheme(entry, path, errors);
    if (theme === undefined) {
      return [];
    }
    const namePath = `${path}.name`;
    const firstUse = namePaths.get(theme.name);
    if (firstUse !== undefined) {
      errors.push(
        `${namePath}: duplicate theme name ${describe(theme.name)} (first used at ${firstUse})`
      );
      return [];
    }
    namePaths.set(theme.name, namePath);
    return [theme];
  });
  const [first, ...rest] = themes;
  if (errors.length > 0 || first === undefined) {
    return { ok: false, errors };
  }
  return { ok: true, themes: [first, ...rest] };
}
