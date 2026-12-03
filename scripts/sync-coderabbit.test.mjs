import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { check } from './check-coderabbit-drift.mjs';
import { sync } from './sync-coderabbit.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const basePath = resolve(here, '../coderabbit/base.yaml');
const base = readFileSync(basePath, 'utf8');
const script = resolve(here, 'sync-coderabbit.mjs');

const extra = `    - path: '**/*.sh'
      instructions: >-
        Flag unquoted variable expansions.
`;

function withExtra(text) {
  return text.replace(
    '    # END repo-specific path_instructions',
    `${extra}    # END repo-specific path_instructions`
  );
}

test('a missing file becomes the base', () => {
  const result = sync(base, null);
  assert.equal(result.text, base);
  assert.equal(check(base, result.text).ok, true);
});

test('an outdated copy is updated and keeps its repo-specific rules', () => {
  const outdated = withExtra(base).replace('  poem: false', '  poem: true');
  const result = sync(base, outdated);
  assert.equal(result.keptRegion, true);
  assert.equal(result.keptLines, 7);
  assert.match(result.text, /Flag unquoted variable expansions/);
  assert.match(result.text, / {2}poem: false/);
  assert.equal(check(base, result.text).ok, true);
});

test('a copy without markers cannot be overwritten by the sync', () => {
  const unmarked = base.replace(/^ *# (BEGIN|END) repo-specific.*\n/gm, '');
  assert.throws(() => sync(base, unmarked), /no repo-specific markers/);
});

test('CLI leaves an unmarked config intact and can make a separate starter', () => {
  const dir = mkdtempSync(join(tmpdir(), 'sync-migrate-'));
  const existing = join(dir, '.coderabbit.yaml');
  const starter = join(dir, '.coderabbit.starter.yaml');
  const unmarked = 'reviews:\n  auto_review:\n    base_branches: [main]\n';
  writeFileSync(existing, unmarked);
  const rejected = spawnSync('node', [script, existing, basePath], { encoding: 'utf8' });
  assert.equal(rejected.status, 1);
  assert.match(rejected.stderr, /create a separate starter config/);
  assert.equal(readFileSync(existing, 'utf8'), unmarked);

  const created = spawnSync('node', [script, starter, basePath], { encoding: 'utf8' });
  assert.equal(created.status, 0);
  assert.equal(readFileSync(starter, 'utf8'), base);
});

test('a copy with the old single marker keeps its rules and gains the new regions', () => {
  const regions =
    /^ *# (BEGIN|END) repo-specific (auto_review|path_filters|reviews|knowledge_base).*\n/gm;
  const legacy = withExtra(base)
    .replace(regions, '')
    .replace(
      '# BEGIN repo-specific path_instructions (extra path_instructions items)',
      '# BEGIN repo-specific (extra path_instructions items only; the drift check ignores this region)'
    )
    .replace('# END repo-specific path_instructions', '# END repo-specific');
  const result = sync(base, legacy);
  assert.equal(result.keptLines, 3);
  assert.deepEqual(result.defaulted, ['auto_review', 'path_filters', 'reviews', 'knowledge_base']);
  assert.match(result.text, /Flag unquoted variable expansions/);
  assert.match(result.text, /base_branches: \['\.\*'\]/);
  assert.equal(check(base, result.text).ok, true);
});

test('a repo base branch override survives a sync', () => {
  const overridden = base.replace("base_branches: ['.*']", 'base_branches: [dev, main]');
  assert.notEqual(overridden, base);
  const result = sync(base, overridden);
  assert.match(result.text, /base_branches: \[dev, main\]/);
  assert.doesNotMatch(result.text, /base_branches: \['\.\*'\]/);
});

test('a region the base no longer has is dropped and reported', () => {
  const extra = base.replace(
    '  # END repo-specific reviews',
    '  # END repo-specific reviews\n  # BEGIN repo-specific retired\n  poem: true\n  # END repo-specific retired'
  );
  const result = sync(base, extra);
  assert.deepEqual(result.dropped, ['retired']);
  assert.equal(result.text, base);
});

test('syncing twice gives the same file', () => {
  const once = sync(base, withExtra(base)).text;
  assert.equal(sync(base, once).text, once);
});

test('CLI writes the synced file and leaves a current one unchanged', () => {
  const dir = mkdtempSync(join(tmpdir(), 'sync-'));
  const target = join(dir, '.coderabbit.yaml');
  writeFileSync(target, withExtra(base).replace('drafts: false', 'drafts: true'));
  const first = spawnSync('node', [script, target, basePath], { encoding: 'utf8' });
  assert.equal(first.status, 0);
  assert.match(first.stdout, /updated: .*kept 7 repo-specific lines/);
  assert.equal(check(base, readFileSync(target, 'utf8')).ok, true);
  const second = spawnSync('node', [script, target, basePath], { encoding: 'utf8' });
  assert.match(second.stdout, /unchanged/);
});
