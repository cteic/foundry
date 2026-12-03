import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { exitCode, run } from './run.ts';

interface Result {
  code: number;
  stdout: string;
  stderr: string;
}

const sharedIgnore = 'node_modules/@cteic/prettier-config/prettierignore';
const nativeLock =
  "lockfileVersion: '9.0'\n\npackages:\n\n  a@1.0.0:\n    resolution: {integrity: sha512-x==}\n";
const formattedLock =
  'lockfileVersion: "9.0"\n\npackages:\n  a@1.0.0:\n    resolution:\n      { integrity: sha512-x== }\n';

let repo = '';

function invoke(...argv: string[]): Result {
  let stdout = '';
  let stderr = '';
  const code = run(argv, {
    cwd: repo,
    stdout: (text) => {
      stdout += text;
    },
    stderr: (text) => {
      stderr += text;
    },
  });
  return { code, stdout, stderr };
}

function write(relativePath: string, text: string): void {
  const full = join(repo, relativePath);
  mkdirSync(join(full, '..'), { recursive: true });
  writeFileSync(full, text);
}

function writeGuardedRepo(): void {
  write(
    'package.json',
    JSON.stringify({
      name: 'consumer',
      scripts: {
        format: `prettier --write . --ignore-path ${sharedIgnore} --ignore-path .prettierignore`,
        'format:check': `prettier --check . --ignore-path ${sharedIgnore} --ignore-path .prettierignore`,
      },
    })
  );
  write(sharedIgnore, 'pnpm-lock.yaml\npackage-lock.json\nyarn.lock\n*.lock\n');
  write('.prettierignore', 'dist/\ncoverage/\n');
  write('pnpm-lock.yaml', nativeLock);
}

beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), 'lockfile-guard-run-'));
});

afterEach(() => {
  rmSync(repo, { recursive: true, force: true });
});

describe('a guarded repo', () => {
  it('passes and says what it checked', () => {
    writeGuardedRepo();

    const { code, stdout } = invoke();

    expect(code).toBe(exitCode.pass);
    expect(stdout).toContain('lockfile-guard: pass');
    expect(stdout).toContain('1 lockfile(s) against 2 format script(s)');
  });

  it('reports the same verdict as JSON', () => {
    writeGuardedRepo();

    const { code, stdout } = invoke('--json');
    const report: unknown = JSON.parse(stdout);

    expect(code).toBe(exitCode.pass);
    expect(report).toMatchObject({
      pass: true,
      findings: [],
      lockfiles: ['pnpm-lock.yaml'],
      scripts: ['format', 'format:check'],
    });
  });
});

describe('an unguarded repo', () => {
  it('fails and names the lockfile and the fix', () => {
    write('package.json', JSON.stringify({ scripts: { format: 'prettier --write .' } }));
    write('pnpm-lock.yaml', nativeLock);

    const { code, stdout } = invoke();

    expect(code).toBe(exitCode.findings);
    expect(stdout).toContain('lockfile-guard: FAIL');
    expect(stdout).toContain('protected  pnpm-lock.yaml');
    expect(stdout).toContain('--ignore-path node_modules/@cteic/prettier-config/prettierignore');
  });

  it('fails a lockfile a formatter has already rewritten', () => {
    writeGuardedRepo();
    write('pnpm-lock.yaml', formattedLock);

    const { code, stdout } = invoke();

    expect(code).toBe(exitCode.findings);
    expect(stdout).toContain('native  pnpm-lock.yaml');
    expect(stdout).toContain('pnpm install --lockfile-only');
  });

  it('explains why the diff size is the tell', () => {
    write('package.json', JSON.stringify({ scripts: { format: 'prettier --write .' } }));
    write('pnpm-lock.yaml', nativeLock);

    expect(invoke().stdout).toContain('Whichever ran last wins');
  });
});

describe('a repo with nothing to guard', () => {
  it('passes when it has no lockfile', () => {
    write('package.json', JSON.stringify({ scripts: { format: 'prettier --write .' } }));

    const { code, stdout } = invoke();

    expect(code).toBe(exitCode.pass);
    expect(stdout).toContain('No lockfile found.');
  });

  it('passes a repo with no scripts at all', () => {
    write('package.json', JSON.stringify({ name: 'consumer' }));
    write('pnpm-lock.yaml', nativeLock);

    expect(invoke().code).toBe(exitCode.pass);
  });
});

describe('the command line', () => {
  it('checks the directory given by --root', () => {
    write('nested/package.json', JSON.stringify({ scripts: { format: 'prettier --write .' } }));
    write('nested/pnpm-lock.yaml', nativeLock);

    const { code, stdout } = invoke('--root', 'nested');

    expect(code).toBe(exitCode.findings);
    expect(stdout).toContain('protected  pnpm-lock.yaml');
  });

  it('prints help and exits 0', () => {
    const { code, stdout } = invoke('--help');

    expect(code).toBe(exitCode.pass);
    expect(stdout).toContain('lockfile-guard:');
    expect(stdout).toContain('--ignore-path');
  });

  it('prints its version', () => {
    expect(invoke('--version').stdout.trim()).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it('rejects an unknown flag', () => {
    const { code, stderr } = invoke('--nope');

    expect(code).toBe(exitCode.error);
    expect(stderr).toContain('lockfile-guard:');
  });

  it('reports a missing package.json as a usage error', () => {
    write('pnpm-lock.yaml', nativeLock);

    const { code, stderr } = invoke();

    expect(code).toBe(exitCode.error);
    expect(stderr).toContain('package.json not found');
  });

  it('reports an unreadable ignore file as an error, not a finding', () => {
    write('package.json', JSON.stringify({ scripts: { format: 'prettier --write .' } }));
    write('pnpm-lock.yaml', nativeLock);
    mkdirSync(join(repo, '.prettierignore'));

    const { code, stderr } = invoke();

    expect(code).toBe(exitCode.error);
    expect(stderr).toContain('cannot read');
    expect(stderr).toContain('.prettierignore');
  });

  it('reports package.json that is not JSON', () => {
    write('package.json', 'not json');
    write('pnpm-lock.yaml', nativeLock);

    expect(invoke().code).toBe(exitCode.error);
  });
});
