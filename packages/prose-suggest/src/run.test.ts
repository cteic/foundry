import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { run, type Suggester } from './run.ts';
import { SuggestError } from './suggest.ts';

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

function commit(path: string, content: string, message: string): void {
  writeFileSync(join(repo, path), content);
  git('add', '--all');
  git('commit', '--quiet', '--message', message);
}

async function suggestCli(argv: string[], suggester?: Suggester) {
  let stdout = '';
  let stderr = '';
  const code = await run(
    argv,
    { cwd: repo, stdout: (text) => (stdout += text), stderr: (text) => (stderr += text) },
    suggester
  );
  return { code, stdout, stderr };
}

beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), 'prose-suggest-'));
  git('init', '--quiet', '--initial-branch', 'main');
  commit('README.md', '# Project\n\nOld text is just here.\n', 'chore: initial commit');
  git('switch', '--quiet', '--create', 'feat/docs');
});

afterEach(() => {
  rmSync(repo, { recursive: true, force: true });
});

describe('prose-suggest', () => {
  it('prints each flagged sentence with the rewrite the model returned', async () => {
    commit('guide.md', 'The guide simply explains setup.\n', 'docs: add the guide');
    const fake: Suggester = (items) =>
      Promise.resolve(
        items.map((_item, index) => ({ id: index + 1, rewrite: 'The guide explains setup.' }))
      );

    const result = await suggestCli(['--base', 'main'], fake);

    expect(result.code).toBe(0);
    expect(result.stdout).toContain('guide.md:1\n  filler: "simply" is filler. Delete it');
    expect(result.stdout).toContain(
      '  - The guide simply explains setup.\n  + The guide explains setup.'
    );
    expect(result.stdout).not.toContain('Old text');
  });

  it('prints the prompt with --dry-run and calls no model', async () => {
    commit('guide.md', 'It probably works.\n', 'docs: add the guide');
    const never: Suggester = () => Promise.reject(new Error('called'));

    const result = await suggestCli(['--base', 'main', '--dry-run'], never);

    expect(result.code).toBe(0);
    expect(result.stdout).toContain('<sentence>It probably works.</sentence>');
  });

  it('says so when nothing is flagged', async () => {
    commit('guide.md', 'The guide explains setup.\n', 'docs: add the guide');

    const result = await suggestCli(['--base', 'main']);

    expect(result.stdout).toContain('no flagged sentences');
  });

  it('skips files the repo ignores and lines with the allow comment', async () => {
    writeFileSync(join(repo, '.pr-clean.json'), JSON.stringify({ ignore: ['vendor/**'] }));
    commit('guide.md', 'It just works. <!-- pr-clean-allow -->\n', 'docs: add the guide');
    execFileSync('mkdir', ['-p', join(repo, 'vendor')]);
    commit('vendor/notes.md', 'It simply works.\n', 'docs: add vendored notes');
    const never: Suggester = () => Promise.reject(new Error('called'));

    const result = await suggestCli(['--base', 'main'], never);

    expect(result.stdout).toContain('no flagged sentences');
  });

  it('exits 2 and prints the reason when the model refuses or the reply is cut off', async () => {
    commit('guide.md', 'It probably works.\n', 'docs: add the guide');
    const refuses: Suggester = () =>
      Promise.reject(new SuggestError('The model declined the request.'));

    const result = await suggestCli(['--base', 'main'], refuses);

    expect(result.code).toBe(2);
    expect(result.stderr).toContain('The model declined the request.');
  });

  it('prints the source Markdown, not the cleaned sentence', async () => {
    commit('guide.md', 'Simply run `pnpm test` first.\n', 'docs: add the guide');
    const fake: Suggester = () => Promise.resolve([{ id: 1, rewrite: 'Run `pnpm test` first.' }]);

    const result = await suggestCli(['--base', 'main'], fake);

    expect(result.stdout).toContain('  - Simply run `pnpm test` first.');
  });

  it('exits 2 on a bad flag or a missing base', async () => {
    expect((await suggestCli(['--nope'])).code).toBe(2);
    expect((await suggestCli(['--base', 'missing'])).code).toBe(2);
    expect((await suggestCli(['--base', 'main', '--max-sentence-words', '0'])).code).toBe(2);
  });
});
