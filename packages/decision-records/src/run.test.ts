import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { run } from './run.ts';

interface Result {
  code: number;
  stdout: string;
  stderr: string;
}

let repo = '';

function git(...args: string[]): void {
  execFileSync('git', args, {
    cwd: repo,
    stdio: 'pipe',
    env: {
      ...process.env,
      GIT_CONFIG_GLOBAL: '/dev/null',
      GIT_CONFIG_NOSYSTEM: '1',
      GIT_AUTHOR_NAME: 'Test Author',
      GIT_AUTHOR_EMAIL: 'author@example.com',
      GIT_COMMITTER_NAME: 'Test Author',
      GIT_COMMITTER_EMAIL: 'author@example.com',
    },
  });
}

function write(path: string, status: string, body = 'We chose it.'): void {
  const file = join(repo, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `# Title\n\n- Status: ${status}\n\n${body}\n`);
}

function commitAll(message: string): void {
  git('add', '--all');
  git('commit', '--quiet', '--message', message);
}

function check(...argv: string[]): Result {
  let stdout = '';
  let stderr = '';
  const code = run(argv, {
    cwd: repo,
    stdout: (text) => (stdout += text),
    stderr: (text) => (stderr += text),
  });
  return { code, stdout, stderr };
}

beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), 'decision-records-'));
  git('init', '--quiet', '--initial-branch', 'main');
  write('docs/adr/0001-use-postgres.md', 'accepted');
  write('docs/adr/0002-try-edge-cache.md', 'proposed');
  write('docs/adr/template.md', 'proposed');
  write('docs/rfcs/0001-offline-mode.md', 'draft');
  commitAll('docs: add the first records');
  git('switch', '--quiet', '--create', 'feat/change');
});

afterEach(() => {
  rmSync(repo, { recursive: true, force: true });
});

describe('decision-records in a real repository', () => {
  it('passes well-formed records and counts them', () => {
    const result = check('--base', 'main');

    expect(result.code).toBe(0);
    expect(result.stdout).toContain('decision-records: PASS');
    expect(result.stdout).toContain('2 ADRs in docs/adr');
    expect(result.stdout).toContain('1 RFC in docs/rfcs');
  });

  it('warns and exits 0 by default when the ADR folder is missing', () => {
    rmSync(join(repo, 'docs/adr'), { recursive: true });

    const result = check();

    expect(result.code).toBe(0);
    expect(result.stdout).toContain('decision-records: WARN');
    expect(result.stdout).toContain('[missing-adr-dir]');
  });

  it('exits 1 with --strict when the ADR folder is missing', () => {
    rmSync(join(repo, 'docs/adr'), { recursive: true });

    const result = check('--strict');

    expect(result.code).toBe(1);
    expect(result.stdout).toContain('decision-records: FAIL');
  });

  it('fails a pull request that edits the body of an accepted ADR', () => {
    write('docs/adr/0001-use-postgres.md', 'accepted', 'We chose it for other reasons.');
    commitAll('docs: rewrite history');

    const result = check('--base', 'main', '--strict');

    expect(result.code).toBe(1);
    expect(result.stdout).toContain('docs/adr/0001-use-postgres.md  [frozen-body-edited]');
  });

  it('allows a pull request that supersedes an accepted ADR and edits a proposed one', () => {
    write('docs/adr/0001-use-postgres.md', 'superseded by 0003');
    write('docs/adr/0002-try-edge-cache.md', 'accepted', 'We measured it first.');
    write('docs/adr/0003-use-sqlite.md', 'accepted');
    commitAll('docs: supersede the database decision');

    const result = check('--base', 'main', '--strict');

    expect(result.stdout).toContain('decision-records: PASS');
    expect(result.code).toBe(0);
  });

  it('fails a pull request that deletes an accepted ADR', () => {
    rmSync(join(repo, 'docs/adr/0001-use-postgres.md'));
    commitAll('docs: drop a record');

    const result = check('--base', 'main', '--strict');

    expect(result.code).toBe(1);
    expect(result.stdout).toContain('[frozen-record-removed]');
  });

  it('reads other folders with --adr-dir and --rfc-dir, and prints JSON', () => {
    write('decisions/0001-first.md', 'accepted');
    write('decisions/0001-second.md', 'nonsense');

    const result = check('--adr-dir', 'decisions', '--rfc-dir', 'proposals', '--json');
    const report: unknown = JSON.parse(result.stdout);

    expect(report).toMatchObject({
      verdict: 'warn',
      adrs: 2,
      rfcs: 0,
      findings: [{ rule: 'duplicate-number' }, { rule: 'invalid-status' }],
    });
  });

  it('exits 2 on a base ref that does not exist and on an unknown flag', () => {
    const missing = check('--base', 'origin/nope');
    const unknown = check('--block');

    expect(missing.code).toBe(2);
    expect(missing.stderr).toContain('Cannot find the base ref "origin/nope"');
    expect(unknown.code).toBe(2);
    expect(unknown.stderr).toContain('--help');
  });
});
