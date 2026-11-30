import {
  coversLockfile,
  defaultIgnoreFile,
  effectiveIgnoreFiles,
  ignorePatterns,
  parsePrettierCommand,
} from './ignore-coverage.ts';
import { fingerprintOf, type Lockfile } from './lockfiles.ts';

/** Which check produced a finding. */
export type CheckName = 'protected' | 'native';

export interface Finding {
  check: CheckName;
  /** The lockfile the finding is about, relative to the repo root. */
  path: string;
  message: string;
  fix: string;
}

export interface FormatScript {
  /** The package.json script name, such as `format:check`. */
  name: string;
  command: string;
}

export interface LockfileContents extends Lockfile {
  text: string;
}

export interface CheckInput {
  scripts: FormatScript[];
  lockfiles: LockfileContents[];
  /** Reads an ignore file relative to the repo root, or undefined when it is missing. */
  readIgnore: (path: string) => string | undefined;
}

export interface CheckOutput {
  findings: Finding[];
  /** Human-readable notes about what could not be checked, and why. */
  notes: string[];
}

interface ScriptCoverage {
  script: FormatScript;
  /** Files Prettier reads for this script, implicit default included. */
  ignoreFiles: string[];
  /** Files the command names with --ignore-path. Empty means it names none. */
  explicitPaths: string[];
  patterns: string[];
  missing: string[];
}

function coverageOf(script: FormatScript, readIgnore: CheckInput['readIgnore']): ScriptCoverage {
  const invocation = parsePrettierCommand(script.command);
  const ignoreFiles = effectiveIgnoreFiles(invocation);
  const patterns: string[] = [];
  const missing: string[] = [];
  for (const file of ignoreFiles) {
    const text = readIgnore(file);
    if (text === undefined) {
      missing.push(file);
      continue;
    }
    patterns.push(...ignorePatterns(text));
  }
  return { script, ignoreFiles, explicitPaths: invocation.ignorePaths, patterns, missing };
}

function unprotectedFix(coverage: ScriptCoverage): string {
  const { explicitPaths } = coverage;
  const flags = [
    '--ignore-path node_modules/@cteic/prettier-config/prettierignore',
    `--ignore-path ${defaultIgnoreFile}`,
  ].join(' ');
  const hasDroppedDefault = explicitPaths.length > 0 && !explicitPaths.includes(defaultIgnoreFile);
  const dropped = hasDroppedDefault
    ? ` It passes --ignore-path, so ${defaultIgnoreFile} is no longer read on its own.`
    : '';
  return `Add the shared ignore list to the "${coverage.script.name}" script:${dropped}\n    prettier --check . ${flags}`;
}

function protectedFindings(coverage: ScriptCoverage, lockfiles: LockfileContents[]): Finding[] {
  return lockfiles
    .filter((lockfile) => !coversLockfile(coverage.patterns, lockfile.name))
    .map((lockfile) => ({
      check: 'protected' as const,
      path: lockfile.path,
      message: `The "${coverage.script.name}" script lets Prettier rewrite it. Ignore files read: ${coverage.ignoreFiles.join(', ')}`,
      fix: unprotectedFix(coverage),
    }));
}

function nativeFindings(lockfiles: LockfileContents[]): Finding[] {
  return lockfiles
    .filter((lockfile) => fingerprintOf(lockfile.name, lockfile.text) === 'formatted')
    .map((lockfile) => ({
      check: 'native' as const,
      path: lockfile.path,
      message:
        'A formatter has already rewritten it: resolution blocks are expanded or scalars are double quoted. The next install reverts that, so the churn lands in someone else’s diff.',
      fix: 'Run the install once so pnpm rewrites it, and commit that with the script change:\n    pnpm install --lockfile-only',
    }));
}

function scriptNotes(coverage: ScriptCoverage): string[] {
  return coverage.missing.map(
    (file) =>
      `"${coverage.script.name}" reads ${file}, which does not exist. Prettier treats it as empty.`
  );
}

/** Run both checks. Pure: every input is supplied, nothing is read from disk. */
export function runChecks(input: CheckInput): CheckOutput {
  const { scripts, lockfiles, readIgnore } = input;
  if (lockfiles.length === 0) {
    return { findings: [], notes: ['No lockfile found.'] };
  }
  const prettierScripts = scripts.filter(
    (script) => parsePrettierCommand(script.command).usesPrettier
  );
  const notes = scripts
    .filter((script) => !parsePrettierCommand(script.command).usesPrettier)
    .map(
      (script) =>
        `"${script.name}" does not run Prettier, so the protected check skipped it. Check its formatter's own ignore list.`
    );
  if (prettierScripts.length === 0) {
    notes.push('No format script runs Prettier, so only the lockfile format was checked.');
  }
  const coverages = prettierScripts.map((script) => coverageOf(script, readIgnore));
  const findings = [
    ...coverages.flatMap((coverage) => protectedFindings(coverage, lockfiles)),
    ...nativeFindings(lockfiles),
  ];
  return { findings, notes: [...notes, ...coverages.flatMap(scriptNotes)] };
}
