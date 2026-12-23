import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import process from 'node:process';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const workflow = parse(readFileSync(join(root, '.github/workflows/pr-clean.yml'), 'utf8'));
const job = workflow.jobs['pr-clean'];
const step = job.steps.find(
  ({ name }) => name === 'Check the commits, the PR text, the Claude settings and the prose'
);

const owner = { name: 'Pete Watters', email: '2938440+pete-watters@users.noreply.github.com' };
const renovate = {
  name: 'renovate[bot]',
  email: '29139614+renovate[bot]@users.noreply.github.com',
};

function git(cwd, identity, ...args) {
  const result = spawnSync('git', args, {
    cwd,
    encoding: 'utf8',
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: identity.name,
      GIT_AUTHOR_EMAIL: identity.email,
      GIT_COMMITTER_NAME: identity.name,
      GIT_COMMITTER_EMAIL: identity.email,
    },
  });
  assert.equal(result.status, 0, result.stderr);
}

function check(identities, { headConfig } = {}) {
  const workspace = mkdtempSync(join(tmpdir(), 'pr-clean-workflow-'));
  const repo = join(workspace, 'repo');
  mkdirSync(repo);
  symlinkSync(root, join(workspace, 'foundry'));
  git(repo, owner, 'init', '--quiet');
  git(repo, owner, 'commit', '--quiet', '--allow-empty', '-m', 'chore: base');
  git(repo, owner, 'update-ref', 'refs/remotes/origin/dev', 'HEAD');
  for (const identity of identities) {
    git(repo, identity, 'commit', '--quiet', '--allow-empty', '-m', 'chore: change');
  }
  if (headConfig !== undefined) {
    writeFileSync(join(repo, '.pr-clean.json'), JSON.stringify(headConfig));
    git(repo, owner, 'add', '.pr-clean.json');
    git(repo, owner, 'commit', '--quiet', '-m', 'chore: change the pr-clean config');
  }
  const run = spawnSync('bash', ['-e', '-c', step.run], {
    cwd: repo,
    encoding: 'utf8',
    env: {
      ...process.env,
      GITHUB_WORKSPACE: workspace,
      RUNNER_TEMP: workspace,
      PR_BODY: '## Summary\n\n- Change\n\n## Linked issue\n\nRefs CTE-1',
      BASE_REF: 'dev',
      EXTRA_AUTHORS: '',
      CLAUDE_SETTINGS: 'false',
      PROSE: 'false',
      DEFAULT_AUTHORS: step.env.DEFAULT_AUTHORS,
    },
  });
  return { status: run.status, output: run.stdout + run.stderr };
}

test('commits by the owner pass', () => {
  const { status, output } = check([owner, owner]);
  assert.equal(status, 0, output);
});

test('a commit by anyone else fails, even next to owner commits', () => {
  const { status, output } = check([owner, { name: 'Someone Else', email: 'someone@example.com' }]);
  assert.equal(status, 1);
  assert.match(output, /not on the allowed list/);
});

test('the owner name with another email fails', () => {
  const { status } = check([{ name: owner.name, email: 'pete@example.com' }]);
  assert.equal(status, 1);
});

test('a Renovate commit pushed onto a person branch passes', () => {
  const { status, output } = check([owner, renovate]);
  assert.equal(status, 0, output);
});

test('a PR that Renovate opens skips the job', () => {
  assert.match(job.if, /github\.event\.pull_request\.user\.type != 'Bot'/);
});

// The config can skip rules and allow authors, so the PR must not supply it.
test('a PR cannot switch off the author rule from its own .pr-clean.json', () => {
  const stranger = { name: 'Someone Else', email: 'someone@example.com' };
  const { status, output } = check([stranger], { headConfig: { skip: ['author', 'trailers'] } });
  assert.equal(status, 1, output);
  assert.match(output, /not on the allowed list/);
});

test('a PR cannot allow its own author from its own .pr-clean.json', () => {
  const stranger = { name: 'Someone Else', email: 'someone@example.com' };
  const { status, output } = check([stranger], {
    headConfig: { allowAuthors: ['Someone Else <someone@example.com>'] },
  });
  assert.equal(status, 1, output);
  assert.match(output, /not on the allowed list/);
});

test('Vale reads the config from the base branch too', () => {
  const vale = job.steps.find(({ name }) => name === 'Run Vale on the added prose lines');
  assert.match(vale.run, /--config-ref "origin\/\$BASE_REF"/);
});

test('only a same-repo dev to main PR skips the job', () => {
  assert.match(
    job.if,
    /github\.event\.pull_request\.head\.repo\.full_name == github\.repository &&\s+github\.event\.pull_request\.head\.ref == 'dev'/
  );
});
