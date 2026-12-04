import { generate, outputFormats, type OutputFormat } from './generate/index.ts';
import { defaultDarkTheme, defaultLightTheme, presetThemes } from './presets.ts';

export interface Io {
  stdout: (text: string) => void;
  stderr: (text: string) => void;
}

function isOutputFormat(value: string | undefined): value is OutputFormat {
  return outputFormats.some((format) => format === value);
}

/** Prints the preset themes in one format. Returns the process exit code. */
export function run(args: readonly string[], io: Io): number {
  const [format] = args;
  if (!isOutputFormat(format)) {
    io.stderr(`Usage: cteic-tokens <${outputFormats.join('|')}>\n`);
    return 1;
  }
  const others = presetThemes.filter(
    (theme) => theme.name !== defaultLightTheme.name && theme.name !== defaultDarkTheme.name
  );
  io.stdout(generate(format, [defaultLightTheme, defaultDarkTheme, ...others]));
  return 0;
}
