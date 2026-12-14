import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import process from 'node:process';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const workflow = parse(readFileSync(join(root, '.github/workflows/pr-checks.yml'), 'utf8'));
const job = workflow.jobs.size;
const step = job.steps.find(({ name }) => name === 'Check the PR size');
const override = job.steps.find(({ name }) => name === 'Find who added the override label');

function git(cwd, ...args) {
  execFileSync('git', args, {
    cwd,
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: 'Test',
      GIT_AUTHOR_EMAIL: 'test@example.com',
      GIT_COMMITTER_NAME: 'Test',
      GIT_COMMITTER_EMAIL: 'test@example.com',
    },
  });
}

// A workspace laid out like the job's: the PR checkout in repo/, and this
// foundry checkout reachable as foundry/.
function workspaceWith(files) {
  const workspace = mkdtempSync(join(tmpdir(), 'pr-size-workflow-'));
  symlinkSync(root, join(workspace, 'foundry'));
  const repo = join(workspace, 'repo');
  mkdirSync(repo);
  git(repo, 'init', '--quiet', '--initial-branch', 'dev');
  writeFileSync(join(repo, 'README.md'), 'base\n');
  git(repo, 'add', '.');
  git(repo, 'commit', '--quiet', '-m', 'base');
  git(repo, 'update-ref', 'refs/remotes/origin/dev', 'HEAD');
  git(repo, 'switch', '--quiet', '-c', 'feature');
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(repo, path)), { recursive: true });
    writeFileSync(join(repo, path), text);
  }
  git(repo, 'add', '.');
  git(repo, 'commit', '--quiet', '-m', 'change');
  return workspace;
}

function lines(count) {
  return Array.from({ length: count }, (_, index) => `line ${index}`).join('\n') + '\n';
}

function check(workspace, labelActor = '') {
  const run = spawnSync('bash', ['-c', step.run], {
    cwd: join(workspace, 'repo'),
    encoding: 'utf8',
    env: {
      ...process.env,
      GITHUB_WORKSPACE: workspace,
      BASE_REF: 'dev',
      LABEL: 'large-pr-approved',
      LABEL_ACTOR: labelActor,
      APPROVERS: 'pete-watters\nsecond-owner',
    },
  });
  return { status: run.status, output: run.stdout + run.stderr };
}

const tooBig = workspaceWith({ 'src/big.ts': lines(600) });

test('a PR over the line limit fails with no label', () => {
  const { status, output } = check(tooBig);
  assert.equal(status, 1, output);
  assert.match(output, /::error::This PR is over the size limit/);
});

test('the same PR passes once an approver adds the label', () => {
  const { status, output } = check(tooBig, 'pete-watters');
  assert.equal(status, 0, output);
  assert.match(output, /::notice::.*pete-watters added the large-pr-approved label/);
});

test('any approver in the list counts', () => {
  assert.equal(check(tooBig, 'second-owner').status, 0);
});

test('a label added by someone else does not count', () => {
  const { status, output } = check(tooBig, 'someone-else');
  assert.equal(status, 1, output);
  assert.match(output, /someone-else added the large-pr-approved label, but only an approver/);
});

test('an approver name must match the whole line', () => {
  assert.equal(check(tooBig, 'pete').status, 1);
});

test('a PR with 10 files fails on the file limit', () => {
  const files = Object.fromEntries(
    Array.from({ length: 10 }, (_, index) => [`src/f${index}.ts`, 'x\n'])
  );
  assert.equal(check(workspaceWith(files)).status, 1);
});

test('a PR under both limits passes', () => {
  assert.equal(check(workspaceWith({ 'src/small.ts': lines(50) })).status, 0);
});

test('a lockfile-only change counts as no lines', () => {
  const { status, output } = check(workspaceWith({ 'pnpm-lock.yaml': lines(5000) }));
  assert.equal(status, 0, output);
  assert.match(output, /0 changed lines/);
});

test('a broken base is an error, not an override', () => {
  const workspace = workspaceWith({ 'src/small.ts': 'x\n' });
  const run = spawnSync('bash', ['-c', step.run], {
    cwd: join(workspace, 'repo'),
    encoding: 'utf8',
    env: {
      ...process.env,
      GITHUB_WORKSPACE: workspace,
      BASE_REF: 'missing',
      LABEL: 'large-pr-approved',
      LABEL_ACTOR: 'pete-watters',
      APPROVERS: 'pete-watters',
    },
  });
  assert.equal(run.status, 2);
});

function labelActor(events) {
  const dir = mkdtempSync(join(tmpdir(), 'pr-size-override-'));
  const eventsFile = join(dir, 'events.json');
  writeFileSync(eventsFile, JSON.stringify(events));
  const gh = join(dir, 'gh');
  writeFileSync(
    gh,
    [
      '#!/usr/bin/env bash',
      'while [ "$#" -gt 0 ]; do',
      '  if [ "$1" = "--jq" ]; then filter="$2"; fi',
      '  shift',
      'done',
      'jq -r "$filter" "$EVENTS_FILE"',
    ].join('\n')
  );
  chmodSync(gh, 0o755);
  const output = join(dir, 'output');
  writeFileSync(output, '');
  const run = spawnSync('bash', ['-c', override.run], {
    encoding: 'utf8',
    env: {
      ...process.env,
      PATH: `${dir}:${process.env.PATH}`,
      EVENTS_FILE: eventsFile,
      GITHUB_OUTPUT: output,
      REPO: 'cteic/example',
      NUMBER: '1',
      LABEL: 'large-pr-approved',
    },
  });
  assert.equal(run.status, 0, run.stderr);
  return readFileSync(output, 'utf8');
}

function labelEvent(event, login, name = 'large-pr-approved') {
  return { event, actor: { login }, label: { name } };
}

test('the override actor is whoever added the label last', () => {
  assert.equal(
    labelActor([
      labelEvent('labeled', 'someone-else'),
      labelEvent('unlabeled', 'someone-else'),
      labelEvent('labeled', 'pete-watters'),
      labelEvent('labeled', 'pete-watters', 'other-label'),
    ]),
    'actor=pete-watters\n'
  );
});

test('a label removed after an approver added it gives no override actor', () => {
  assert.equal(
    labelActor([labelEvent('labeled', 'pete-watters'), labelEvent('unlabeled', 'someone-else')]),
    'actor=\n'
  );
});

test('the size job measures the PR head, not the merge commit', () => {
  const checkout = job.steps.find(({ with: inputs }) => inputs?.path === 'repo');
  assert.equal(checkout.with.ref, '${{ github.event.pull_request.head.sha }}');
});

test('the size job skips bots and release PRs and reads only what it needs', () => {
  assert.match(job.if, /user\.type != 'Bot'/);
  assert.match(job.if, /head\.ref == 'dev' && github\.event\.pull_request\.base\.ref == 'main'/);
  assert.deepEqual(job.permissions, {
    contents: 'read',
    issues: 'read',
    'pull-requests': 'read',
  });
});

test('the self caller re-runs on label changes and grants the read scopes', () => {
  const self = parse(readFileSync(join(root, '.github/workflows/pr-checks-self.yml'), 'utf8'));
  assert.ok(self.on.pull_request.types.includes('labeled'));
  assert.ok(self.on.pull_request.types.includes('unlabeled'));
  assert.deepEqual(self.permissions, {
    contents: 'read',
    issues: 'read',
    'pull-requests': 'read',
  });
});
