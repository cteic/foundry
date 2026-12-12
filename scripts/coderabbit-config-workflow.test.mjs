import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const workflow = parse(readFileSync(join(root, '.github/workflows/coderabbit-config.yml'), 'utf8'));
const compare = workflow.jobs['coderabbit-config'].steps.find(
  (step) => step.name === 'Compare .coderabbit.yaml with the shared config'
);

// Lays out the two checkouts the workflow makes, then runs its compare step.
function runCheck(config) {
  const dir = mkdtempSync(join(tmpdir(), 'coderabbit-config-'));
  mkdirSync(join(dir, 'repo'));
  mkdirSync(join(dir, 'foundry/scripts'), { recursive: true });
  mkdirSync(join(dir, 'foundry/coderabbit'));
  for (const file of [
    'coderabbit/base.yaml',
    'scripts/check-coderabbit-drift.mjs',
    'scripts/coderabbit-regions.mjs',
  ]) {
    copyFileSync(join(root, file), join(dir, 'foundry', file));
  }
  if (config !== null) writeFileSync(join(dir, 'repo/.coderabbit.yaml'), config);
  return spawnSync('bash', ['-e', '-c', compare.run], { cwd: dir, encoding: 'utf8' });
}

const own = readFileSync(join(root, '.coderabbit.yaml'), 'utf8');

test('a config that matches the shared one passes', () => {
  const run = runCheck(own);
  assert.equal(run.status, 0, run.stderr);
});

test('a config changed outside its regions fails with how to fix it', () => {
  const run = runCheck(own.replace('drafts: false', 'drafts: true'));
  assert.notEqual(run.status, 0);
  assert.match(run.stdout, /::error file=\.coderabbit\.yaml::.*sync-coderabbit\.mjs/);
});

test('a repo with no config fails', () => {
  const run = runCheck(null);
  assert.notEqual(run.status, 0);
  assert.match(run.stdout, /has no \.coderabbit\.yaml/);
});
