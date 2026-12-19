import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

import { GitError, namesAt, resolveBase, textAt, type Base } from './git.ts';
import {
  checkFolder,
  checkFrozen,
  numberOf,
  recordsIn,
  type Finding,
  type MarkdownFile,
} from './records.ts';
import { decideVerdict, formatReport, type Report } from './report.ts';

export interface Io {
  cwd: string;
  stdout: (text: string) => void;
  stderr: (text: string) => void;
}

export class UsageError extends Error {}

export const exitCode = { pass: 0, findings: 1, error: 2 } as const;

const help = `decision-records: check a repo's RFCs and architecture decision records

Usage: decision-records [options]

Options:
  --base <ref>     Compare with this ref, and report an accepted ADR whose text changed
  --adr-dir <dir>  Folder that holds the ADRs. Default: docs/adr
  --rfc-dir <dir>  Folder that holds the RFCs. Default: docs/rfcs
  --strict         Exit 1 when there is a finding. Without it, findings are warnings
  --json           Print the report as JSON
  --version        Print the version
  --help           Print this help

Exit codes: 0 no finding, or findings without --strict. 1 findings with --strict.
2 usage or git error.
`;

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
        base: { type: 'string' },
        'adr-dir': { type: 'string' },
        'rfc-dir': { type: 'string' },
        strict: { type: 'boolean' },
        json: { type: 'boolean' },
        version: { type: 'boolean' },
        help: { type: 'boolean' },
      },
    }).values;
  } catch (error) {
    throw new UsageError(error instanceof Error ? error.message : String(error));
  }
}

function readFolder(cwd: string, dir: string): MarkdownFile[] | undefined {
  const folder = join(cwd, dir);
  if (!existsSync(folder)) {
    return undefined;
  }
  return readdirSync(folder, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.md'))
    .map((entry) => ({ name: entry.name, text: readFileSync(join(folder, entry.name), 'utf8') }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function checkFrozenRecords(cwd: string, base: Base, dir: string): Finding[] {
  const head = new Map((readFolder(cwd, dir) ?? []).map((file) => [file.name, file.text]));
  return namesAt(cwd, base.sha, dir)
    .filter((name) => numberOf(name) !== undefined)
    .flatMap((name) => {
      const path = `${dir}/${name}`;
      return checkFrozen(path, textAt(cwd, base.sha, path), head.get(name));
    });
}

interface Flags {
  base: string | undefined;
  adrDir: string;
  rfcDir: string;
  strict: boolean;
}

function buildReport(cwd: string, flags: Flags): Report {
  const adrs = readFolder(cwd, flags.adrDir);
  const rfcs = readFolder(cwd, flags.rfcDir);
  const base = flags.base === undefined ? undefined : resolveBase(cwd, flags.base);
  const findings = [
    ...checkFolder('adr', flags.adrDir, adrs),
    ...checkFolder('rfc', flags.rfcDir, rfcs),
    ...(base === undefined ? [] : checkFrozenRecords(cwd, base, flags.adrDir)),
  ];
  return {
    verdict: decideVerdict(findings.length, flags.strict),
    strict: flags.strict,
    adrDir: flags.adrDir,
    rfcDir: flags.rfcDir,
    adrs: recordsIn(adrs ?? []).length,
    rfcs: recordsIn(rfcs ?? []).length,
    base,
    findings,
  };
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
    const report = buildReport(io.cwd, {
      base: values.base,
      adrDir: values['adr-dir'] ?? 'docs/adr',
      rfcDir: values['rfc-dir'] ?? 'docs/rfcs',
      strict: values.strict === true,
    });
    io.stdout(values.json === true ? `${JSON.stringify(report, null, 2)}\n` : formatReport(report));
    return report.verdict === 'fail' ? exitCode.findings : exitCode.pass;
  } catch (error) {
    if (error instanceof UsageError) {
      io.stderr(`decision-records: ${error.message}\nRun decision-records --help for usage.\n`);
      return exitCode.error;
    }
    if (error instanceof GitError) {
      io.stderr(`decision-records: git failed: ${error.message}\n`);
      return exitCode.error;
    }
    throw error;
  }
}
