import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import process from 'node:process';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function workflow(name) {
  return parse(readFileSync(join(root, '.github/workflows', name), 'utf8'));
}

function gate(results, { name = 'ci.yml', job = 'passed' } = {}) {
  const { run } = workflow(name).jobs[job].steps[0];
  const result = spawnSync('bash', ['-c', run], {
    encoding: 'utf8',
    env: { ...process.env, RESULTS: results.join(' ') },
  });
  return { status: result.status, output: result.stdout + result.stderr };
}

for (const [name, gateName] of [
  ['ci.yml', 'CI passed'],
  ['checks.yml', 'Checks passed'],
]) {
  test(`${name} has one gate job that waits on every other job`, () => {
    const { jobs } = workflow(name);
    const others = Object.keys(jobs).filter((id) => id !== 'passed');
    assert.equal(jobs.passed.name, gateName);
    assert.equal(jobs.passed.if, 'always()');
    assert.deepEqual([...jobs.passed.needs].sort(), others.sort());
  });

  test(`${name} gate passes on success and skipped`, () => {
    assert.equal(gate(['success', 'skipped', 'success'], { name }).status, 0);
  });

  for (const bad of ['failure', 'cancelled']) {
    test(`${name} gate fails when a job finished as ${bad}`, () => {
      const { status, output } = gate(['success', bad], { name });
      assert.equal(status, 1);
      assert.match(output, new RegExp(`::error::A required job finished as ${bad}`));
    });
  }
}

test('the reusable checks install with a frozen lockfile and scripts off', () => {
  const { inputs } = workflow('checks.yml').on.workflow_call;
  assert.equal(
    inputs['install-command'].default,
    'pnpm install --frozen-lockfile --ignore-scripts'
  );
});

test('CI installs with a frozen lockfile and scripts off', () => {
  const installs = Object.values(workflow('ci.yml').jobs)
    .flatMap(({ steps = [] }) => steps)
    .map(({ run }) => run ?? '')
    .filter((run) => run.startsWith('pnpm install'));
  assert.ok(installs.length > 0);
  for (const run of installs) assert.equal(run, 'pnpm install --frozen-lockfile --ignore-scripts');
});

test('no reusable checks step splices an input into its script', () => {
  for (const job of Object.values(workflow('checks.yml').jobs)) {
    for (const { run = '' } of job.steps ?? []) assert.doesNotMatch(run, /\$\{\{\s*inputs\./);
  }
});
