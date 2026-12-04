import {
  coversLockfile,
  defaultIgnoreFile,
  effectiveIgnoreFiles,
  ignorePatterns,
  pathFromIgnoreFile,
  prettierInvocations,
  type PrettierInvocation,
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

interface IgnoreFile {
  /** Path relative to the repo root. */
  path: string;
  patterns: string[];
}

interface ScriptCoverage {
  script: FormatScript;
  /** Files Prettier reads for this invocation, implicit defaults included. */
  ignoreFiles: string[];
  /** Files the command names with --ignore-path. Empty means it names none. */
  explicitPaths: string[];
  /** The ignore files that exist, each with its own ordered patterns. */
  files: IgnoreFile[];
  missing: string[];
}

function coverageOf(
  script: FormatScript,
  invocation: PrettierInvocation,
  readIgnore: CheckInput['readIgnore']
): ScriptCoverage {
  const ignoreFiles = effectiveIgnoreFiles(invocation);
  const files: IgnoreFile[] = [];
  const missing: string[] = [];
  for (const file of ignoreFiles) {
    const text = readIgnore(file);
    if (text === undefined) {
      missing.push(file);
      continue;
    }
    files.push({ path: file, patterns: ignorePatterns(text) });
  }
  return { script, ignoreFiles, explicitPaths: invocation.ignorePaths, files, missing };
}

/** Prettier skips a file when any one of the ignore files it reads ignores it. */
function isCovered(coverage: ScriptCoverage, lockfile: LockfileContents): boolean {
  return coverage.files.some((file) =>
    coversLockfile(file.patterns, pathFromIgnoreFile(file.path, lockfile.path))
  );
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
    .filter((lockfile) => !isCovered(coverage, lockfile))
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
  const parsed = scripts.map((script) => ({
    script,
    invocations: prettierInvocations(script.command),
  }));
  const notes = parsed
    .filter(({ invocations }) => invocations.length === 0)
    .map(({ script }) => script)
    .map(
      (script) =>
        `"${script.name}" does not run Prettier, so the protected check skipped it. Check its formatter's own ignore list.`
    );
  if (parsed.every(({ invocations }) => invocations.length === 0)) {
    notes.push('No format script runs Prettier, so only the lockfile format was checked.');
  }
  const coverages = parsed.flatMap(({ script, invocations }) =>
    invocations.map((invocation) => coverageOf(script, invocation, readIgnore))
  );
  const findings = [
    ...coverages.flatMap((coverage) => protectedFindings(coverage, lockfiles)),
    ...nativeFindings(lockfiles),
  ];
  return { findings, notes: [...new Set([...notes, ...coverages.flatMap(scriptNotes)])] };
}
