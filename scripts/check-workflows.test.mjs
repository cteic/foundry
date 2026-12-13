import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { checkRepo, lintWorkflow } from './check-workflows.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const fixtures = join(root, 'scripts/fixtures/workflows');
const cli = join(root, 'scripts/check-workflows.mjs');

function fixture(name) {
  return readFileSync(join(fixtures, name), 'utf8');
}

function rules(name) {
  return lintWorkflow(fixture(name)).map(({ rule }) => rule);
}

function repoWith(name) {
  const dir = mkdtempSync(join(tmpdir(), 'check-workflows-'));
  mkdirSync(join(dir, '.github/workflows'), { recursive: true });
  cpSync(join(fixtures, name), join(dir, '.github/workflows', name));
  return dir;
}

test('a workflow that pins, times out and scopes its token passes', () => {
  assert.deepEqual(lintWorkflow(fixture('clean.yml')), []);
});

for (const [name, rule] of [
  ['unpinned-action.yml', 'unpinned-action'],
  ['missing-timeout.yml', 'missing-timeout'],
  ['write-all-permissions.yml', 'broad-permissions'],
  ['top-level-write.yml', 'broad-permissions'],
  ['no-permissions.yml', 'broad-permissions'],
]) {
  test(`${name} fails with ${rule} and nothing else`, () => {
    assert.deepEqual(rules(name), [rule]);
  });

  test(`the CLI exits 1 on a repo holding ${name}`, () => {
    const run = spawnSync('node', [cli, repoWith(name)], { encoding: 'utf8' });
    assert.equal(run.status, 1, run.stdout);
    assert.match(
      run.stdout,
      new RegExp(`::error file=\\.github/workflows/${name},line=\\d+,title=${rule}::`)
    );
  });
}

test('the CLI passes on a repo holding only the clean workflow', () => {
  const run = spawnSync('node', [cli, repoWith('clean.yml')], { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stdout);
});

test('a job-level write-all fails even under a read-only workflow', () => {
  const jobWriteAll = [
    'permissions:',
    '  contents: read',
    'jobs:',
    '  a:',
    '    runs-on: ubuntu-latest',
    '    timeout-minutes: 5',
    '    permissions: write-all',
    '    steps: []',
  ].join('\n');
  assert.deepEqual(
    lintWorkflow(jobWriteAll).map(({ rule, line }) => ({ rule, line })),
    [{ rule: 'broad-permissions', line: 7 }]
  );
});

test('a write-all reached through a YAML alias fails at the alias line', () => {
  const aliased = [
    'env:',
    '  MODE: &broad write-all',
    'permissions: *broad',
    'jobs:',
    '  a:',
    '    runs-on: ubuntu-latest',
    '    timeout-minutes: 5',
    '    steps: []',
  ].join('\n');
  assert.deepEqual(
    lintWorkflow(aliased).map(({ rule, line }) => ({ rule, line })),
    [{ rule: 'broad-permissions', line: 3 }]
  );
});

test('a job-level write-all and a workflow-wide write reached through aliases both fail', () => {
  const aliased = [
    'env:',
    '  MODE: &broad write-all',
    '  SCOPE: &write write',
    'permissions:',
    '  contents: *write',
    'jobs:',
    '  a:',
    '    runs-on: ubuntu-latest',
    '    timeout-minutes: 5',
    '    permissions: *broad',
    '    steps: []',
  ].join('\n');
  assert.deepEqual(
    lintWorkflow(aliased).map(({ rule, line }) => ({ rule, line })),
    [
      { rule: 'broad-permissions', line: 5 },
      { rule: 'broad-permissions', line: 10 },
    ]
  );
});

test('a file that is not valid YAML throws', () => {
  assert.throws(() => lintWorkflow('jobs:\n  a: [\n'), /not valid YAML/);
});

test('every workflow in this repo passes', () => {
  assert.deepEqual(checkRepo(root), []);
});
