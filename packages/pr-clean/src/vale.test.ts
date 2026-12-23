import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { alertsOnAddedLines, formatAlerts, parseValeOutput, runValeCheck } from './vale.ts';

const hasVale = spawnSync('vale', ['--version']).status === 0;

let repo = '';

function git(...args: string[]): void {
  execFileSync('git', args, {
    cwd: repo,
    stdio: 'pipe',
    env: {
      ...process.env,
      GIT_CONFIG_GLOBAL: '/dev/null',
      GIT_CONFIG_NOSYSTEM: '1',
      GIT_AUTHOR_NAME: 'Ada Example',
      GIT_AUTHOR_EMAIL: 'ada@example.com',
      GIT_COMMITTER_NAME: 'Ada Example',
      GIT_COMMITTER_EMAIL: 'ada@example.com',
    },
  });
}

function write(path: string, content: string): void {
  const file = join(repo, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, content);
}

function commitAll(message: string): void {
  git('add', '--all');
  git('commit', '--quiet', '--message', message);
}

function check(...argv: string[]) {
  let stdout = '';
  let stderr = '';
  const code = runValeCheck(argv, {
    cwd: repo,
    stdout: (text) => (stdout += text),
    stderr: (text) => (stderr += text),
  });
  return { code, stdout, stderr };
}

// A stand-in for Vale that reports one error on every line of each file it gets,
// naming the alert level it was given.
function fakeVale(): string {
  const path = join(repo, '.fake-vale.mjs');
  writeFileSync(
    path,
    `#!/usr/bin/env node
import { readFileSync } from 'node:fs';
const level = process.argv.find((arg) => arg.startsWith('--minAlertLevel='))?.split('=')[1];
const files = process.argv.slice(process.argv.indexOf('--') + 1);
const report = Object.fromEntries(files.map((file) => [file, readFileSync(file, 'utf8').split('\\n').filter(Boolean).map((_text, index) => ({ Line: index + 1, Check: 'Fake.Rule', Message: 'flagged at ' + level, Severity: 'error', Match: 'x' }))]));
process.stdout.write(JSON.stringify(report));
process.exitCode = 1;
`
  );
  chmodSync(path, 0o755);
  return path;
}

beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), 'pr-clean-vale-'));
  git('init', '--quiet', '--initial-branch', 'main');
  write('docs/guide.md', 'Old line one.\n');
  commitAll('chore: initial commit');
  git('switch', '--quiet', '--create', 'feat/docs');
});

afterEach(() => {
  rmSync(repo, { recursive: true, force: true });
});

describe('parseValeOutput', () => {
  it('reads alerts per file and makes absolute paths repo-relative', () => {
    const output = JSON.stringify({
      '/work/repo/docs/a.md': [
        {
          Line: 3,
          Check: 'Vale.Repetition',
          Message: 'repeated',
          Severity: 'error',
          Match: 'the the',
        },
        { Line: 'bad' },
      ],
    });

    expect(parseValeOutput(output, '/work/repo')).toEqual([
      {
        path: 'docs/a.md',
        line: 3,
        check: 'Vale.Repetition',
        message: 'repeated',
        severity: 'error',
        match: 'the the',
      },
    ]);
  });

  it('treats empty output as no alerts and rejects text that is not JSON', () => {
    expect(parseValeOutput('', '/r')).toEqual([]);
    expect(() => parseValeOutput('E100 runtime error', '/r')).toThrow('Vale did not print JSON');
  });
});

describe('alertsOnAddedLines', () => {
  const alert = { path: 'a.md', check: 'X', message: 'm', match: 'x' };

  it('keeps alerts on added lines at or above the level', () => {
    const alerts = [
      { ...alert, line: 1, severity: 'error' },
      { ...alert, line: 2, severity: 'error' },
      { ...alert, line: 1, severity: 'warning' },
    ];
    const added = [{ path: 'a.md', line: 1, text: 'new' }];

    expect(alertsOnAddedLines(alerts, added, 'error')).toEqual([alerts[0]]);
    expect(alertsOnAddedLines(alerts, added, 'warning')).toHaveLength(2);
  });
});

describe('formatAlerts', () => {
  it('prints each alert with its place and rule', () => {
    const text = formatAlerts(
      [
        {
          path: 'a.md',
          line: 2,
          check: 'AISpeak.Phrases',
          message: 'AI phrase',
          severity: 'error',
          match: 'leverage',
        },
      ],
      1
    );

    expect(text).toContain('pr-clean-vale: FAIL');
    expect(text).toContain('a.md:2  AISpeak.Phrases: AI phrase');
  });
});

describe('pr-clean-vale with a stand-in Vale', () => {
  it('reports only alerts on lines the branch added', () => {
    write('docs/guide.md', 'Old line one.\nNew line two.\n');
    write('src/a.ts', 'export const a = 1;\n');
    commitAll('docs: extend the guide');

    const result = check('--base', 'main', '--vale', fakeVale());

    expect(result.code).toBe(1);
    expect(result.stdout).toContain('docs/guide.md:2  Fake.Rule: flagged');
    expect(result.stdout).not.toContain('docs/guide.md:1');
    expect(result.stdout).not.toContain('src/a.ts');
  });

  it('skips ignored files and lines with the allow comment', () => {
    write('docs/guide.md', 'Old line one.\nKept as is. <!-- pr-clean-allow -->\n');
    write('CHANGELOG.md', 'Generated.\n');
    write('.pr-clean.json', JSON.stringify({ ignore: ['CHANGELOG.md'] }));
    commitAll('docs: add allowed text');

    const result = check('--base', 'main', '--vale', fakeVale());

    expect(result.stdout).toContain('no changed prose files');
    expect(result.code).toBe(0);
  });

  it('reads the ignore list from --config-ref, not from the branch', () => {
    write('docs/guide.md', 'Old line one.\nNew line two.\n');
    write('.pr-clean.json', JSON.stringify({ ignore: ['docs/**'] }));
    commitAll('docs: extend the guide');

    expect(check('--base', 'main', '--vale', fakeVale()).code).toBe(0);

    const result = check('--base', 'main', '--config-ref', 'main', '--vale', fakeVale());

    expect(result.code).toBe(1);
    expect(result.stdout).toContain('docs/guide.md:2  Fake.Rule');
  });

  it('checks a file whose name starts with a hyphen', () => {
    write('-dash.md', 'New line.\n');
    commitAll('docs: add a file');

    const result = check('--base', 'main', '--vale', fakeVale());

    expect(result.code).toBe(1);
    expect(result.stdout).toContain('-dash.md:1  Fake.Rule');
  });

  it('passes the alert level to Vale', () => {
    write('docs/guide.md', 'Old line one.\nNew line two.\n');
    commitAll('docs: extend the guide');

    const result = check('--base', 'main', '--min-alert-level', 'warning', '--vale', fakeVale());

    expect(result.stdout).toContain('docs/guide.md:2  Fake.Rule: flagged at warning');
  });

  it('checks the committed file, not the working tree', () => {
    write('docs/guide.md', 'Old line one.\nNew line two.\n');
    commitAll('docs: extend the guide');
    const vale = fakeVale();
    rmSync(join(repo, 'docs/guide.md'));

    const result = check('--base', 'main', '--vale', vale);

    expect(result.code).toBe(1);
    expect(result.stdout).toContain('docs/guide.md:2  Fake.Rule');
  });

  it('exits 2 when Vale is missing or the level is unknown', () => {
    write('docs/guide.md', 'Old line one.\nNew.\n');
    commitAll('docs: change');

    expect(check('--base', 'main', '--vale', join(repo, 'no-vale')).stderr).toContain(
      'Cannot run Vale'
    );
    expect(check('--base', 'main', '--min-alert-level', 'loud').code).toBe(2);
  });
});

describe.skipIf(!hasVale)('pr-clean-vale with the shared config and real Vale', () => {
  it('fails the gated rules on added lines and passes plain prose', () => {
    write(
      'docs/guide.md',
      'Old line one.\nThere is a cache that we leverage.\nThe the build passes.\nIt is easy.\n'
    );
    write('docs/plain.mdx', 'The cache stores each build.\n');
    commitAll('docs: add text');

    const result = check('--base', 'main');

    expect(result.code).toBe(1);
    expect(result.stdout).toContain('docs/guide.md:2  write-good.ThereIs');
    expect(result.stdout).toContain('docs/guide.md:2  AISpeak.Phrases');
    expect(result.stdout).toContain('docs/guide.md:3  Vale.Repetition');
    expect(result.stdout).toContain('docs/guide.md:4  alex.Condescending');
    expect(result.stdout).not.toContain('plain.mdx');
  });
});
