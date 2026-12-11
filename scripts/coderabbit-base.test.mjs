import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { test } from 'node:test';
import { parse } from 'yaml';

const base = parse(
  await readFile(join(import.meta.dirname, '..', 'coderabbit', 'base.yaml'), 'utf8')
);

// Each finishing touch that can push a commit or open a pull request.
const committing = ['autofix', 'fix_ci', 'resolve_merge_conflict', 'simplify', 'unit_tests'];

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function enabledAt(path) {
  let node = base;
  for (const key of path) {
    assert.ok(isRecord(node) && key in node, `${path.join('.')}.enabled is missing from base.yaml`);
    node = node[key];
  }
  assert.ok(
    isRecord(node) && 'enabled' in node,
    `${path.join('.')}.enabled is missing from base.yaml`
  );
  return node.enabled;
}

test('the base turns off every finishing touch that commits', () => {
  for (const key of committing) {
    assert.equal(enabledAt(['reviews', 'finishing_touches', key]), false, `${key} must be off`);
  }
});

test('the base turns off automatic approvals', () => {
  assert.equal(enabledAt(['reviews', 'auto_approvals']), false, 'auto_approvals must be off');
});

test('the base keeps the CodeRabbit summary out of PR descriptions', () => {
  assert.equal(base.reviews.high_level_summary, false);
});
