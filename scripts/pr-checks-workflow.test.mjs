import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import process from 'node:process';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const workflow = parse(readFileSync(join(root, '.github/workflows/pr-checks.yml'), 'utf8'));
const job = workflow.jobs['issue-link'];
const step = job.steps.find(({ name }) => name === 'Check the PR body links an issue');

function check(body, { prefix = 'CTE', allowTypeTag = 'true' } = {}) {
  const run = spawnSync('bash', ['-e', '-c', step.run], {
    encoding: 'utf8',
    env: { ...process.env, PR_BODY: body, PREFIX: prefix, ALLOW_TYPE_TAG: allowTypeTag },
  });
  return { status: run.status, output: run.stdout + run.stderr };
}

const linked = [
  '## Linked issue\n\nCloses CTE-175',
  '## Linked issue\n\nRefs CTE-175',
  'Fixes: CTE-9 and more',
  'resolves cte-12',
  '- Implements CTE-1.',
];

const unlinked = [
  '## Summary\n\n- Add a page',
  'Mentions CTE-175 with no link word',
  'Closes ACME-175',
  'Closes CTE-',
  'Closes XCTE-175',
];

for (const body of linked) {
  test(`a body that links an issue passes: ${JSON.stringify(body)}`, () => {
    assert.equal(check(body).status, 0);
  });
}

for (const body of unlinked) {
  test(`a body with no linked issue fails: ${JSON.stringify(body)}`, () => {
    const { status, output } = check(body);
    assert.equal(status, 1);
    assert.match(output, /::error::The PR body links no issue/);
  });
}

test('a Type: tag passes unless the caller turns it off', () => {
  assert.equal(check('## Linked issue\n\nType: chore').status, 0);
  assert.equal(check('## Linked issue\n\nType: chore', { allowTypeTag: 'false' }).status, 1);
});

test('only Type: chore passes, not another type', () => {
  assert.equal(check('## Linked issue\n\n  Type: chore  ').status, 0);
  assert.equal(check('## Linked issue\n\nType: feature').status, 1);
  assert.equal(check('## Linked issue\n\nType: chores').status, 1);
});

test('another team key is honoured', () => {
  assert.equal(check('Closes OPS-4', { prefix: 'OPS' }).status, 0);
  assert.equal(check('Closes CTE-4', { prefix: 'OPS' }).status, 1);
});

test('a prefix that is not a plain team key is refused', () => {
  const { status, output } = check('Closes CTE-4', { prefix: 'CTE|.*' });
  assert.equal(status, 1);
  assert.match(output, /issue-prefix must be/);
});

test('the body is read as text, never run as shell', () => {
  assert.equal(check('Closes CTE-1 $(exit 7) `exit 7`').status, 0);
});

test('bot PRs and same-repo dev to main release PRs skip the check', () => {
  assert.match(job.if, /user\.type != 'Bot'/);
  assert.match(job.if, /head\.repo\.full_name == github\.repository &&/);
  assert.match(job.if, /head\.ref == 'dev' && github\.event\.pull_request\.base\.ref == 'main'/);
  assert.deepEqual(job.permissions, {});
});
