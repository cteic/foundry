import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';

import { check, countPages, defaultIgnore, ruleNames } from './check.ts';
import { renderTable } from './report.ts';

export interface Io {
  cwd: string;
  stdout: (text: string) => void;
  stderr: (text: string) => void;
}

export const exitCode = { pass: 0, defects: 1, error: 2 } as const;

const help = `site-check: fail a static build on defects that hide a site from search and AI crawlers

Usage: site-check [options]

Options:
  --build-dir <dir>   Build output to check. Default: dist
  --ignore <regex>    Skip HTML files whose name matches. Repeatable.
                      Default: search engine verification files
  --skip <rule>       Leave a rule out. Repeatable
  --json <file>       Write the findings to a file
  --markdown <file>   Write the table to a file
  --version           Print the version
  --help              Print this help

Rules: ${ruleNames.join(', ')}

Exit codes: 0 no defects, 1 a defect or no pages found, 2 usage error or unreadable file.
`;

class UsageError extends Error {}

interface Flags {
  buildDir: string;
  ignore: RegExp[];
  skip: Set<string>;
  json?: string | undefined;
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

function parseIgnore(patterns: string[] | undefined): RegExp[] {
  if (patterns === undefined) return [...defaultIgnore];
  return patterns.map((pattern) => {
    try {
      return new RegExp(pattern);
    } catch {
      throw new UsageError(`--ignore "${pattern}" is not a valid regular expression.`);
    }
  });
}

function parseSkip(rules: string[] | undefined): Set<string> {
  const unknown = (rules ?? []).find((rule) => !ruleNames.includes(rule));
  if (unknown !== undefined) {
    throw new UsageError(`--skip "${unknown}" is not a rule. Rules: ${ruleNames.join(', ')}.`);
  }
  return new Set(rules);
}

function parseFlags(argv: string[]): Flags {
  let values;
  try {
    values = parseArgs({
      args: argv,
      allowPositionals: false,
      options: {
        'build-dir': { type: 'string', default: 'dist' },
        ignore: { type: 'string', multiple: true },
        skip: { type: 'string', multiple: true },
        json: { type: 'string' },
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
    ignore: parseIgnore(values.ignore),
    skip: parseSkip(values.skip),
    json: values.json,
    markdown: values.markdown,
    isHelp: values.help === true,
    isVersion: values.version === true,
  };
}

function report(flags: Flags, io: Io): number {
  const buildDir = resolve(io.cwd, flags.buildDir);
  if (!existsSync(buildDir)) {
    throw new UsageError(`build directory not found: ${buildDir}. Build first.`);
  }
  if (countPages(buildDir, flags.ignore) === 0) {
    io.stderr('site-check: no HTML pages found.\n');
    return exitCode.defects;
  }
  const findings = check(buildDir, { ignore: flags.ignore, skip: flags.skip });
  const table = renderTable(findings);
  io.stdout(`${table}\n`);
  if (flags.json !== undefined) {
    writeFileSync(resolve(io.cwd, flags.json), `${JSON.stringify(findings, null, 2)}\n`);
  }
  if (flags.markdown !== undefined) {
    writeFileSync(resolve(io.cwd, flags.markdown), `${table}\n`);
  }
  if (findings.length === 0) return exitCode.pass;
  io.stderr(`site-check: ${String(findings.length)} defect(s).\n`);
  return exitCode.defects;
}

function isFileError(error: unknown): error is Error {
  return (
    error instanceof Error &&
    'code' in error &&
    typeof error.code === 'string' &&
    /^E[A-Z]+$/.test(error.code)
  );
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
      io.stderr(`site-check: ${error.message}\nRun site-check --help for usage.\n`);
      return exitCode.error;
    }
    if (isFileError(error)) {
      io.stderr(`site-check: ${error.message}\n`);
      return exitCode.error;
    }
    throw error;
  }
}
