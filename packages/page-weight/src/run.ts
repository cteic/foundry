import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';

import { defaultBudget, defaultIgnore, measure, type PageMeasurement } from './measure.ts';
import { parseBase, renderTable } from './report.ts';

export interface Io {
  cwd: string;
  stdout: (text: string) => void;
  stderr: (text: string) => void;
}

export const exitCode = { pass: 0, overBudget: 1, error: 2 } as const;

const help = `page-weight: measure the gzipped HTML, CSS and JS of every page in a static build

Usage: page-weight [options]

Options:
  --build-dir <dir>   Build output to measure. Default: dist
  --budget <kB>       Budget per page in kB. Default: 16
  --ignore <regex>    Skip HTML files whose name matches. Repeatable.
                      Default: search engine verification files
  --json <file>       Write the measurements to a file
  --base <file>       A --json file from the base commit. Adds a "vs base" column
  --markdown <file>   Write the table to a file
  --version           Print the version
  --help              Print this help

Exit codes: 0 every page within budget, 1 a page over budget or no pages found,
2 usage error or unreadable file.

Meets the measure script contract of cteic/foundry's bundle-size workflow.
`;

class UsageError extends Error {}

interface Flags {
  buildDir: string;
  budget: number;
  ignore: RegExp[];
  json?: string | undefined;
  base?: string | undefined;
  markdown?: string | undefined;
  isHelp: boolean;
  isVersion: boolean;
}

function version(): string {
  const manifest: unknown = JSON.parse(
    readFileSync(new URL('../package.json', import.meta.url), 'utf8')
  );
  if (typeof manifest === 'object' && manifest !== null && 'version' in manifest) {
    return String(manifest.version);
  }
  return 'unknown';
}

function parseBudget(text: string | undefined): number {
  if (text === undefined) {
    return defaultBudget;
  }
  const kilobytes = Number(text);
  if (!Number.isFinite(kilobytes) || kilobytes <= 0) {
    throw new UsageError(`--budget must be a positive number of kB, got "${text}".`);
  }
  return Math.round(kilobytes * 1024);
}

function parseIgnore(patterns: string[] | undefined): RegExp[] {
  if (patterns === undefined) {
    return [...defaultIgnore];
  }
  return patterns.map((pattern) => {
    try {
      return new RegExp(pattern);
    } catch {
      throw new UsageError(`--ignore "${pattern}" is not a valid regular expression.`);
    }
  });
}

function parseFlags(argv: string[]): Flags {
  let values;
  try {
    values = parseArgs({
      args: argv,
      allowPositionals: false,
      options: {
        'build-dir': { type: 'string', default: 'dist' },
        budget: { type: 'string' },
        ignore: { type: 'string', multiple: true },
        json: { type: 'string' },
        base: { type: 'string' },
        markdown: { type: 'string' },
        version: { type: 'boolean' },
        help: { type: 'boolean' },
      },
    }).values;
  } catch (error) {
    throw new UsageError(error instanceof Error ? error.message : String(error));
  }
  return {
    buildDir: values['build-dir'],
    budget: parseBudget(values.budget),
    ignore: parseIgnore(values.ignore),
    json: values.json,
    base: values.base,
    markdown: values.markdown,
    isHelp: values.help === true,
    isVersion: values.version === true,
  };
}

function readBase(path: string): Map<string, number> {
  try {
    return parseBase(readFileSync(path, 'utf8'));
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new UsageError(`cannot read --base ${path}: ${reason}`);
  }
}

function measureBuild(flags: Flags, io: Io): PageMeasurement[] {
  const buildDir = resolve(io.cwd, flags.buildDir);
  if (!existsSync(buildDir)) {
    throw new UsageError(`build directory not found: ${buildDir}. Build first.`);
  }
  return measure(buildDir, { budget: flags.budget, ignore: flags.ignore });
}

function report(flags: Flags, io: Io): number {
  const rows = measureBuild(flags, io);
  const base = flags.base === undefined ? undefined : readBase(resolve(io.cwd, flags.base));
  const table = renderTable(rows, base);
  io.stdout(`${table}\n`);
  if (flags.json !== undefined) {
    writeFileSync(resolve(io.cwd, flags.json), `${JSON.stringify(rows, null, 2)}\n`);
  }
  if (flags.markdown !== undefined) {
    writeFileSync(resolve(io.cwd, flags.markdown), `${table}\n`);
  }
  if (rows.length === 0) {
    io.stderr('page-weight: no HTML pages found.\n');
    return exitCode.overBudget;
  }
  const over = rows.filter((row) => row.status === 'FAIL');
  if (over.length > 0) {
    io.stderr(`page-weight: ${String(over.length)} page(s) over budget.\n`);
    return exitCode.overBudget;
  }
  return exitCode.pass;
}

export function run(argv: string[], io: Io): number {
  try {
    const flags = parseFlags(argv);
    if (flags.isHelp) {
      io.stdout(help);
      return exitCode.pass;
    }
    if (flags.isVersion) {
      io.stdout(`${version()}\n`);
      return exitCode.pass;
    }
    return report(flags, io);
  } catch (error) {
    if (error instanceof UsageError) {
      io.stderr(`page-weight: ${error.message}\nRun page-weight --help for usage.\n`);
      return exitCode.error;
    }
    if (
      error instanceof Error &&
      'code' in error &&
      typeof error.code === 'string' &&
      /^E[A-Z]+$/.test(error.code)
    ) {
      io.stderr(`page-weight: ${error.message}\n`);
      return exitCode.error;
    }
    throw error;
  }
}
