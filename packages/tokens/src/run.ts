import { parseArgs } from 'node:util';

import { generate, outputFormats, type OutputFormat } from './generate/index.ts';
import { defaultDarkTheme, defaultLightTheme, presetThemes } from './presets.ts';
import { parseThemeFile } from './theme-file.ts';
import { auditTheme, createTheme, type Theme } from './theme.ts';

export interface Io {
  stdout: (text: string) => void;
  stderr: (text: string) => void;
  /** Returns the file's text, or `undefined` when it does not exist. */
  readFile: (path: string) => string | undefined;
  writeFile: (path: string, text: string) => void;
}

const USAGE = `Usage: cteic-tokens <${outputFormats.join('|')}> [--themes <file.json>] [--out <path> [--check]] [--strict]\n`;

function isOutputFormat(value: string | undefined): value is OutputFormat {
  return outputFormats.some((format) => format === value);
}

function presets(): [Theme, ...Theme[]] {
  const others = presetThemes.filter(
    (theme) => theme.name !== defaultLightTheme.name && theme.name !== defaultDarkTheme.name
  );
  return [defaultLightTheme, defaultDarkTheme, ...others];
}

interface Options {
  format: OutputFormat;
  themes: string | undefined;
  out: string | undefined;
  check: boolean;
  strict: boolean;
}

function parse(args: readonly string[]) {
  try {
    return parseArgs({
      args: [...args],
      allowPositionals: true,
      options: {
        themes: { type: 'string' },
        out: { type: 'string' },
        check: { type: 'boolean', default: false },
        strict: { type: 'boolean', default: false },
      },
    });
  } catch {
    return undefined;
  }
}

/** Reads the arguments, or prints the usage and returns `undefined`. */
function readOptions(args: readonly string[], io: Io): Options | undefined {
  const parsed = parse(args);
  const [format, ...extra] = parsed?.positionals ?? [];
  if (parsed === undefined || !isOutputFormat(format) || extra.length > 0) {
    io.stderr(USAGE);
    return undefined;
  }
  const { themes, out, check, strict } = parsed.values;
  if (check && out === undefined) {
    io.stderr(`--check needs --out <path>\n${USAGE}`);
    return undefined;
  }
  return { format, themes, out, check, strict };
}

function loadThemes(path: string, io: Io): [Theme, ...Theme[]] | undefined {
  const text = io.readFile(path);
  if (text === undefined) {
    io.stderr(`${path}: file not found\n`);
    return undefined;
  }
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (error) {
    const reason = error instanceof Error ? ` ${error.message}` : '';
    io.stderr(`${path}: not valid JSON.${reason}\n`);
    return undefined;
  }
  const result = parseThemeFile(json);
  if (!result.ok) {
    io.stderr(result.errors.map((message) => `${path}: ${message}\n`).join(''));
    return undefined;
  }
  const [first, ...rest] = result.themes;
  return [createTheme(first), ...rest.map(createTheme)];
}

/** Prints each pair that misses WCAG AA and returns how many there were. */
function reportContrast(themes: readonly Theme[], io: Io): number {
  const lines = themes.flatMap((theme) =>
    auditTheme(theme).map(
      ({ foreground, background, ratio, required }) =>
        `${theme.name}: ${foreground} on ${background} is ${ratio.toFixed(2)}:1, needs ${String(required)}:1\n`
    )
  );
  io.stderr(lines.join(''));
  return lines.length;
}

/** Generates the output, or prints why a generator refused the themes. */
function render(format: OutputFormat, themes: [Theme, ...Theme[]], io: Io): string | undefined {
  try {
    return generate(format, themes);
  } catch (error) {
    io.stderr(`${error instanceof Error ? error.message : String(error)}\n`);
    return undefined;
  }
}

/** Prints the output, writes it to `out`, or with `check` compares it to `out`. */
function emit(output: string, { out, check }: Options, io: Io): boolean {
  if (out === undefined) {
    io.stdout(output);
    return true;
  }
  if (!check) {
    io.writeFile(out, output);
    return true;
  }
  if (io.readFile(out) === output) {
    return true;
  }
  io.stderr(`${out} is out of date. Run the same command without --check to update it.\n`);
  return false;
}

/**
 * Writes the tokens in one format: the preset themes, or the themes in a `--themes` file.
 * Returns the process exit code.
 */
export function run(args: readonly string[], io: Io): number {
  const options = readOptions(args, io);
  if (options === undefined) {
    return 1;
  }
  const themes = options.themes === undefined ? presets() : loadThemes(options.themes, io);
  if (themes === undefined) {
    return 1;
  }
  const failures = reportContrast(themes, io);
  const output = render(options.format, themes, io);
  if (output === undefined) {
    return 1;
  }
  const isUpToDate = emit(output, options, io);
  return isUpToDate && !(options.strict && failures > 0) ? 0 : 1;
}
