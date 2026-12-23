import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import process from 'node:process';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const workflow = parse(readFileSync(join(root, '.github/workflows/commit-check.yml'), 'utf8'));
const job = workflow.jobs['commit-check'];
const step = job.steps.find(({ name }) => name === 'Check the commits and the PR title');

function git(cwd, ...args) {
  const result = spawnSync('git', args, {
    cwd,
    encoding: 'utf8',
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: 'Test',
      GIT_AUTHOR_EMAIL: 'test@example.com',
      GIT_COMMITTER_NAME: 'Test',
      GIT_COMMITTER_EMAIL: 'test@example.com',
    },
  });
  assert.equal(result.status, 0, result.stderr);
}

// Runs the script from the workflow against a branch that holds these commits.
function check({ commits, title = 'feat(web): add a page', scopes = '' }) {
  const repo = mkdtempSync(join(tmpdir(), 'commit-check-'));
  git(repo, 'init', '--quiet');
  git(repo, 'commit', '--quiet', '--allow-empty', '-m', 'Old message from before the check');
  git(repo, 'update-ref', 'refs/remotes/origin/dev', 'HEAD');
  for (const message of commits) git(repo, 'commit', '--quiet', '--allow-empty', '-m', message);
  const result = spawnSync('bash', ['-e', '-c', step.run], {
    cwd: repo,
    encoding: 'utf8',
    env: {
      ...process.env,
      BASE_REF: 'dev',
      COMMIT_SCOPES: scopes,
      FOUNDRY: root,
      PR_TITLE: title,
    },
  });
  return { status: result.status, output: result.stdout + result.stderr };
}

test('Conventional Commits with a conventional title pass', () => {
  const { status, output } = check({ commits: ['feat(web): add a page', 'chore: tidy up'] });
  assert.equal(status, 0, output);
});

test('a commit without a type fails, even when a later commit is valid', () => {
  const { status, output } = check({ commits: ['Added a page', 'chore: tidy up'] });
  assert.equal(status, 1);
  assert.match(output, /type-empty/);
});

test('a PR title without a type fails', () => {
  const { status, output } = check({ commits: ['feat(web): add a page'], title: 'Add a page' });
  assert.equal(status, 1);
  assert.match(output, /type-empty/);
});

test('a merge message as the PR title fails', () => {
  const { status, output } = check({
    commits: ['feat(web): add a page'],
    title: "Merge branch 'dev' into feat/page",
  });
  assert.equal(status, 1);
  assert.match(output, /type-empty/);
});

test('a PR title is read as text, never run as shell', () => {
  const { status, output } = check({
    commits: ['feat(web): add a page'],
    title: 'fix(web): quote "$(exit 3)" and `exit 4`',
  });
  assert.equal(status, 0, output);
});

test('a long line in a commit body passes', () => {
  const { status, output } = check({ commits: [`fix(web): retry\n\n${'word '.repeat(40)}`] });
  assert.equal(status, 0, output);
});

test('a merge commit passes', () => {
  const { status, output } = check({ commits: ["Merge branch 'dev' into feat/page"] });
  assert.equal(status, 0, output);
});

test('scopes limit the commits and the title', () => {
  const scopes = 'web, worker\ndeps';
  assert.equal(check({ commits: ['fix(worker): retry'], scopes }).status, 0);
  assert.match(check({ commits: ['fix(mobile): retry'], scopes }).output, /scope-enum/);
  assert.equal(
    check({ commits: ['fix(worker): retry'], title: 'fix(mobile): retry', scopes }).status,
    1
  );
});

test('the check skips bots and dev to main release PRs', () => {
  assert.match(job.if, /pull_request\.user\.type != 'Bot'/);
  assert.match(job.if, /head\.ref == 'dev' && .*base\.ref == 'main'/);
});

test('only a same-repo dev to main PR skips the job', () => {
  assert.match(
    job.if,
    /github\.event\.pull_request\.head\.repo\.full_name == github\.repository &&\s+github\.event\.pull_request\.head\.ref == 'dev'/
  );
});
