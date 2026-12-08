import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { test } from 'node:test';

const base = await readFile(join(import.meta.dirname, '..', 'coderabbit', 'base.yaml'), 'utf8');

// Each finishing touch that can push a commit or open a pull request.
const committing = ['autofix', 'fix_ci', 'resolve_merge_conflict', 'simplify', 'unit_tests'];

function enabledUnder(parent, key) {
  const block = base.match(new RegExp(`^ {2}${parent}:\\n((?: {4}.*\\n|\\s*\\n)*)`, 'm'));
  assert.ok(block, `reviews.${parent} is missing from base.yaml`);
  const entry = block[1].match(new RegExp(`^ {4}${key}:\\n {6}enabled: (\\w+)$`, 'm'));
  assert.ok(entry, `reviews.${parent}.${key}.enabled is missing from base.yaml`);
  return entry[1];
}

test('the base turns off every finishing touch that commits', () => {
  for (const key of committing) {
    assert.equal(enabledUnder('finishing_touches', key), 'false', `${key} must be off`);
  }
});

test('the base turns off automatic approvals', () => {
  assert.match(base, /^ {2}auto_approvals:\n {4}enabled: false$/m);
});
