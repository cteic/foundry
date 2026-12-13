import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function read(path) {
  return readFileSync(join(root, path), 'utf8');
}

for (const name of ['CODEOWNERS', 'pull_request_template.md']) {
  test(`foundry's .github/${name} matches the template`, () => {
    assert.equal(read(`.github/${name}`), read(`templates/github/${name}`));
  });
}

test('CODEOWNERS gives every path to the owner and nothing else', () => {
  const rules = read('templates/github/CODEOWNERS')
    .split('\n')
    .filter((line) => line.trim() !== '' && !line.startsWith('#'));
  assert.deepEqual(rules, ['* @pete-watters']);
});

test('the PR template holds exactly the two sections the standards ask for', () => {
  const headings = read('templates/github/pull_request_template.md')
    .split('\n')
    .filter((line) => line.startsWith('#'));
  assert.deepEqual(headings, ['## Summary', '## Linked issue']);
  assert.match(read('agents/pr-standards.md'), /## Summary[\s\S]*## Linked issue/);
});

test('the PR template has no Test Plan section', () => {
  assert.doesNotMatch(read('templates/github/pull_request_template.md'), /test plan/i);
});
