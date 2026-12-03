import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

import { runChecks, type Finding, type FormatScript } from './checks.ts';
import { findLockfiles } from './lockfiles.ts';

export interface Io {
  cwd: string;
  stdout: (text: string) => void;
  stderr: (text: string) => void;
}

export interface Report {
  root: string;
  pass: boolean;
  scripts: string[];
  lockfiles: string[];
  findings: Finding[];
  notes: string[];
}

export const exitCode = { pass: 0, findings: 1, error: 2 } as const;

const scriptNames = ['format', 'format:check'];

const help = `lockfile-guard: fail when a formatter can rewrite a lockfile

A lockfile has one owner: the package manager. A formatter that rewrites it fights
that owner, and whichever ran last wins. The churn then hides the real dependency
change inside it.

Usage: lockfile-guard [options]

Options:
  --root <dir>   Repo root that holds package.json. Default: the current directory
  --json         Print the report as JSON
  --version      Print the version
  --help         Print this help

Checks:
  protected   Every lockfile is ignored by the format scripts' own ignore files
  native      No committed pnpm-lock.yaml carries a formatter's fingerprints

The fix for a failing "protected" check, in the repo's format scripts:
  prettier --check . --ignore-path node_modules/@cteic/prettier-config/prettierignore --ignore-path .prettierignore

Pass both paths. Prettier reads .gitignore and .prettierignore on its own only
while no --ignore-path is given, so naming one file drops the repo's local ignores.

Exit codes: 0 pass, 1 findings, 2 usage error or an unreadable file.
`;

class UsageError extends Error {}

class ReadError extends Error {}

function isFileSystemError(error: unknown): error is NodeJS.ErrnoException {
  return (
    error instanceof Error &&
    'code' in error &&
    typeof error.code === 'string' &&
    'syscall' in error &&
    typeof error.syscall === 'string'
  );
}

function readText(path: string): string {
  try {
    return readFileSync(path, 'utf8');
  } catch (error) {
    if (isFileSystemError(error)) {
      throw new ReadError(`cannot read ${path}: ${error.message}`);
    }
    throw error;
  }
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

function parseFlags(argv: string[]) {
  try {
    return parseArgs({
      args: argv,
      allowPositionals: false,
      options: {
        root: { type: 'string' },
        json: { type: 'boolean' },
        version: { type: 'boolean' },
        help: { type: 'boolean' },
      },
    }).values;
  } catch (error) {
    throw new UsageError(error instanceof Error ? error.message : String(error));
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readFormatScripts(root: string): FormatScript[] {
  const manifestPath = join(root, 'package.json');
  if (!existsSync(manifestPath)) {
    throw new UsageError(`package.json not found at ${manifestPath}.`);
  }
  const manifestText = readText(manifestPath);
  let manifest: unknown;
  try {
    manifest = JSON.parse(manifestText);
  } catch {
    throw new UsageError('package.json is not valid JSON.');
  }
  const scripts = isRecord(manifest) ? manifest.scripts : undefined;
  if (!isRecord(scripts)) {
    return [];
  }
  return scriptNames.flatMap((name) => {
    const command = scripts[name];
    return typeof command === 'string' ? [{ name, command }] : [];
  });
}

export function buildReport(root: string): Report {
  const scripts = readFormatScripts(root);
  const lockfiles = findLockfiles(root).map((lockfile) => ({
    ...lockfile,
    text: readText(join(root, lockfile.path)),
  }));
  const readIgnore = (path: string): string | undefined => {
    const full = join(root, path);
    return existsSync(full) ? readText(full) : undefined;
  };
  const { findings, notes } = runChecks({ scripts, lockfiles, readIgnore });
  return {
    root,
    pass: findings.length === 0,
    scripts: scripts.map((script) => script.name),
    lockfiles: lockfiles.map((lockfile) => lockfile.path),
    findings,
    notes,
  };
}

function noteLines(report: Report): string[] {
  return report.notes.map((note) => `  note: ${note}`);
}

function findingLines(report: Report): string[] {
  return report.findings.flatMap((finding) => [
    `  ${finding.check}  ${finding.path}`,
    `    ${finding.message}`,
    ...finding.fix.split('\n').map((line) => `    ${line}`),
  ]);
}

export function formatReport(report: Report): string {
  const checked = `${String(report.lockfiles.length)} lockfile(s) against ${String(report.scripts.length)} format script(s)`;
  if (report.pass) {
    return [`lockfile-guard: pass. ${checked}.`, ...noteLines(report), ''].join('\n');
  }
  return [
    `lockfile-guard: FAIL. ${String(report.findings.length)} finding(s) in ${checked}.`,
    '',
    ...findingLines(report),
    ...noteLines(report),
    '',
    'Why this matters: Prettier expands pnpm’s inline resolution blocks and flips quoted',
    'keys, then the next install rewrites them inline. Whichever ran last wins, and a',
    'three-package bump arrives as a diff thousands of lines long.',
    '',
  ].join('\n');
}

export function run(argv: string[], io: Io): number {
  try {
    const values = parseFlags(argv);
    if (values.help === true) {
      io.stdout(help);
      return exitCode.pass;
    }
    if (values.version === true) {
      io.stdout(`${version()}\n`);
      return exitCode.pass;
    }
    const root = values.root === undefined ? io.cwd : resolve(io.cwd, values.root);
    const report = buildReport(root);
    io.stdout(values.json === true ? `${JSON.stringify(report, null, 2)}\n` : formatReport(report));
    return report.pass ? exitCode.pass : exitCode.findings;
  } catch (error) {
    if (error instanceof UsageError) {
      io.stderr(`lockfile-guard: ${error.message}\nRun lockfile-guard --help for usage.\n`);
      return exitCode.error;
    }
    if (error instanceof ReadError || isFileSystemError(error)) {
      io.stderr(`lockfile-guard: ${error.message}\n`);
      return exitCode.error;
    }
    throw error;
  }
}
