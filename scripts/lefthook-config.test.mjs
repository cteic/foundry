import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const preset = parse(readFileSync(join(root, 'packages/lefthook-config/lefthook.yml'), 'utf8'));
const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const lefthook = join(root, 'node_modules/.bin/lefthook');

function job(hook, name) {
  return preset[hook].jobs.find((entry) => entry.name === name);
}

test('pre-commit lints, then formats, one at a time', () => {
  assert.equal(preset['pre-commit'].piped, true);
  assert.deepEqual(
    preset['pre-commit'].jobs.map(({ name }) => name),
    ['lint', 'format']
  );
});

test('pre-commit touches staged files only and re-stages its fixes', () => {
  for (const name of ['lint', 'format']) {
    const { run, stage_fixed: stageFixed } = job('pre-commit', name);
    assert.match(run, /\{staged_files\}/);
    assert.equal(stageFixed, true);
  }
});

test('pre-commit never formats the lockfile', () => {
  assert.ok(job('pre-commit', 'format').exclude.includes('pnpm-lock.yaml'));
  assert.match(
    job('pre-commit', 'format').run,
    /--ignore-path node_modules\/@cteic\/prettier-config\/prettierignore/
  );
});

test('pre-push typechecks changed packages and their dependents, never the root', () => {
  const { run } = job('pre-push', 'typecheck');
  assert.match(run, /git symbolic-ref --quiet --short refs\/remotes\/origin\/HEAD/);
  assert.match(run, /git remote set-head origin -a/);
  assert.match(run, /--filter "\.\.\.\[\$base\]"/);
  assert.match(run, /--filter "!\{\.\}"/);
});

test('foundry installs the hooks from its root prepare script, except in CI', () => {
  assert.match(manifest.scripts.prepare, /^\{ \[ -n "\$CI" \] \|\| lefthook install; \} && /);
  assert.match(manifest.scripts.prepare, /--filter @cteic\/eslint-config/);
  assert.match(manifest.scripts.prepare, /--filter @cteic\/prettier-config/);
  assert.ok('lefthook' in manifest.devDependencies);
  assert.match(readFileSync(join(root, 'pnpm-workspace.yaml'), 'utf8'), /^ {2}lefthook: false$/m);
});

test('foundry extends the preset, and lefthook accepts the merged config', () => {
  const own = parse(readFileSync(join(root, 'lefthook.yml'), 'utf8'));
  assert.deepEqual(own.extends, ['packages/lefthook-config/lefthook.yml']);
  const run = spawnSync(lefthook, ['validate'], { cwd: root, encoding: 'utf8' });
  assert.equal(run.status, 0, run.stdout + run.stderr);
});

test('foundry builds before the pre-push typecheck, in order', () => {
  const own = parse(readFileSync(join(root, 'lefthook.yml'), 'utf8'));
  assert.equal(own['pre-push'].piped, true);
  assert.deepEqual(own['pre-push'].jobs, [{ name: 'build', run: 'pnpm run build' }]);
  const dump = spawnSync(lefthook, ['dump'], { cwd: root, encoding: 'utf8' });
  assert.equal(dump.status, 0, dump.stdout + dump.stderr);
  const merged = parse(dump.stdout)['pre-push'];
  assert.equal(merged.piped, true);
  assert.deepEqual(
    merged.jobs.map(({ name }) => name),
    ['build', 'typecheck']
  );
});
