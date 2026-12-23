import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { loadConfig, loadConfigAtRef, UsageError } from './config.ts';
import { parseAddedLines, type AddedLine } from './diff.ts';
import { diffAddedLines, fileAtHead, GitError, repoRoot, resolveBase } from './git.ts';
import { firstMatch } from './glob.ts';
import { allowMarker } from './patterns.ts';
import type { Io } from './run.ts';

export interface ValeAlert {
  path: string;
  line: number;
  check: string;
  message: string;
  severity: string;
  match: string;
}

export class ValeError extends Error {}

const packageDir = dirname(dirname(fileURLToPath(import.meta.url)));

export const sharedValeConfig = join(packageDir, 'vale', '.vale.ini');

export const defaultValeFiles: readonly string[] = ['*.md', '*.mdx'];

const severities = ['suggestion', 'warning', 'error'];

const help = `pr-clean-vale: run Vale on the prose a branch adds

Usage: pr-clean-vale [options]

Runs Vale on the .md and .mdx files the branch changed, with the shared
foundry config, and reports only the alerts on added lines. Old text in a
touched file does not fail the check.

Needs Vale on PATH: https://vale.sh/docs/install

Options:
  --base <ref>              Ref to compare with. Default: origin/HEAD
  --config <path>           Vale config. Default: the shared foundry config
  --config-ref <ref>        Read .pr-clean.json from this git ref, not the working tree
  --files <glob>            Files to check. Repeatable. Default: *.md *.mdx
  --min-alert-level <level> suggestion, warning or error. Default: error
  --vale <path>             Vale binary. Default: vale
  --help                    Print this help

The ignore list in .pr-clean.json applies, and so does a pr-clean-allow comment.

Exit codes: 0 clean, 1 alerts, 2 usage, git or Vale error.
`;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function toAlert(path: string, value: unknown): ValeAlert[] {
  if (
    !isRecord(value) ||
    typeof value.Line !== 'number' ||
    typeof value.Check !== 'string' ||
    typeof value.Message !== 'string' ||
    typeof value.Severity !== 'string'
  ) {
    return [];
  }
  return [
    {
      path,
      line: value.Line,
      check: value.Check,
      message: value.Message,
      severity: value.Severity,
      match: typeof value.Match === 'string' ? value.Match : '',
    },
  ];
}

// Reads Vale's --output=JSON report: an object keyed by file path, each value
// a list of alerts. Paths come back as given, so they are made repo-relative.
export function parseValeOutput(output: string, root: string): ValeAlert[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(output === '' ? '{}' : output);
  } catch {
    throw new ValeError(`Vale did not print JSON: ${output.slice(0, 200)}`);
  }
  if (!isRecord(parsed)) {
    throw new ValeError('Vale printed JSON that is not a report.');
  }
  return Object.entries(parsed).flatMap(([path, alerts]) => {
    const relativePath = isAbsolute(path) ? relative(root, path) : path;
    return Array.isArray(alerts) ? alerts.flatMap((alert) => toAlert(relativePath, alert)) : [];
  });
}

// Keeps the alerts that sit on a line the branch added, at or above the level.
export function alertsOnAddedLines(
  alerts: readonly ValeAlert[],
  added: readonly AddedLine[],
  minLevel: string
): ValeAlert[] {
  const keys = new Set(added.map((line) => `${line.path}:${String(line.line)}`));
  const floor = severities.indexOf(minLevel);
  return alerts.filter(
    (alert) =>
      keys.has(`${alert.path}:${String(alert.line)}`) && severities.indexOf(alert.severity) >= floor
  );
}

export function formatAlerts(alerts: readonly ValeAlert[], files: number): string {
  if (alerts.length === 0) {
    return `pr-clean-vale: PASS\n  ${String(files)} changed prose file(s) checked\n`;
  }
  const rows = alerts.map(
    (alert) =>
      `  ${alert.path}:${String(alert.line)}  ${alert.check}: ${alert.message}\n      ${alert.match}`
  );
  return [
    'pr-clean-vale: FAIL',
    `  ${String(alerts.length)} alert(s) on added lines in ${String(files)} file(s)`,
    '',
    ...rows,
    '',
    '  Rewrite each flagged phrase. Quoted text can end with a pr-clean-allow comment.',
    '',
  ].join('\n');
}

function parseFlags(argv: string[]) {
  try {
    return parseArgs({
      args: argv,
      allowPositionals: false,
      options: {
        base: { type: 'string' },
        config: { type: 'string' },
        'config-ref': { type: 'string' },
        files: { type: 'string', multiple: true },
        'min-alert-level': { type: 'string' },
        vale: { type: 'string' },
        help: { type: 'boolean' },
      },
    }).values;
  } catch (error) {
    throw new UsageError(error instanceof Error ? error.message : String(error));
  }
}

interface ValeRun {
  binary: string;
  config: string;
  level: string;
  // The directory Vale runs in. It holds the files at their repo paths.
  cwd: string;
  files: string[];
}

function runVale({ binary, config, level, cwd, files }: ValeRun): string {
  const args = ['--config', config, `--minAlertLevel=${level}`, '--output=JSON', '--', ...files];
  const result = spawnSync(binary, args, {
    cwd,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  if (result.error !== undefined) {
    throw new ValeError(
      `Cannot run Vale (${binary}): ${result.error.message}. Install it: https://vale.sh/docs/install`
    );
  }
  // Vale exits 1 when it finds error-level alerts, 2 when it cannot run.
  if (result.status !== 0 && result.status !== 1) {
    throw new ValeError(`Vale failed: ${result.stderr.trim() || result.stdout.trim()}`);
  }
  return result.stdout;
}

function minLevel(value: string | undefined): string {
  const level = value ?? 'error';
  if (!severities.includes(level)) {
    throw new UsageError(`--min-alert-level must be one of ${severities.join(', ')}.`);
  }
  return level;
}

function check(values: ReturnType<typeof parseFlags>, io: Io): number {
  const root = repoRoot(io.cwd);
  const configRef = values['config-ref'];
  const config = configRef === undefined ? loadConfig(root) : loadConfigAtRef(root, configRef);
  const level = minLevel(values['min-alert-level']);
  const valeConfig =
    values.config === undefined ? sharedValeConfig : resolve(io.cwd, values.config);
  if (!existsSync(valeConfig)) {
    throw new UsageError(`Cannot find the Vale config: ${valeConfig}`);
  }
  const globs = values.files ?? [...defaultValeFiles];
  const added = parseAddedLines(diffAddedLines(root, resolveBase(root, values.base ?? config.base)))
    .filter((line) => firstMatch(line.path, globs) !== undefined)
    .filter((line) => firstMatch(line.path, config.ignore ?? []) === undefined)
    .filter((line) => !line.text.includes(allowMarker));
  const files = [...new Set(added.map((line) => line.path))];
  if (files.length === 0) {
    io.stdout('pr-clean-vale: no changed prose files.\n');
    return 0;
  }
  // Vale reads a snapshot of HEAD, so uncommitted edits cannot change what the
  // line numbers from the diff point at.
  const snapshot = mkdtempSync(join(tmpdir(), 'pr-clean-vale-'));
  try {
    for (const path of files) {
      mkdirSync(dirname(join(snapshot, path)), { recursive: true });
      writeFileSync(join(snapshot, path), fileAtHead(root, path));
    }
    const binary = values.vale === undefined ? 'vale' : resolve(io.cwd, values.vale);
    const output = runVale({ binary, config: valeConfig, level, cwd: snapshot, files });
    return report(alertsOnAddedLines(parseValeOutput(output, snapshot), added, level), files, io);
  } finally {
    rmSync(snapshot, { recursive: true, force: true });
  }
}

function report(alerts: ValeAlert[], files: readonly string[], io: Io): number {
  io.stdout(formatAlerts(alerts, files.length));
  return alerts.length === 0 ? 0 : 1;
}

export function runValeCheck(argv: string[], io: Io): number {
  try {
    const values = parseFlags(argv);
    if (values.help === true) {
      io.stdout(help);
      return 0;
    }
    return check(values, io);
  } catch (error) {
    if (error instanceof UsageError || error instanceof GitError || error instanceof ValeError) {
      io.stderr(`pr-clean-vale: ${error.message}\n`);
      return 2;
    }
    throw error;
  }
}
