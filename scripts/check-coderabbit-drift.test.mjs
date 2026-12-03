import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { check } from './check-coderabbit-drift.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const basePath = resolve(here, '../coderabbit/base.yaml');
const base = readFileSync(basePath, 'utf8');
const script = resolve(here, 'check-coderabbit-drift.mjs');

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

test('identical copy passes', () => {
  assert.equal(check(base, base).ok, true);
});

test('additions inside the marked region pass', () => {
  assert.equal(check(base, withExtra(base)).ok, true);
});

test('a changed base setting fails', () => {
  const drifted = base.replace('    drafts: false', '    drafts: true');
  const result = check(base, drifted);
  assert.equal(result.ok, false);
  assert.match(result.message, /drafts/);
});

test('a base branch override inside the auto_review region passes', () => {
  const overridden = base.replace("base_branches: ['.*']", 'base_branches: [dev, main]');
  assert.notEqual(overridden, base);
  assert.equal(check(base, overridden).ok, true);
});

test('extra keys inside the reviews and knowledge_base regions pass', () => {
  const extended = base
    .replace(
      '  # END repo-specific reviews',
      "  pre_merge_checks:\n    docstrings:\n      mode: 'off'\n  # END repo-specific reviews"
    )
    .replace(
      '  # END repo-specific knowledge_base',
      '  code_guidelines:\n    enabled: true\n  # END repo-specific knowledge_base'
    );
  assert.equal(check(base, extended).ok, true);
});

test('a missing region fails and names the regions', () => {
  const missing = base.replace(/^ *# (BEGIN|END) repo-specific reviews.*\n/gm, '');
  const result = check(base, missing);
  assert.equal(result.ok, false);
  assert.match(result.message, /regions differ/);
});

test('an END marker that closes the wrong region fails', () => {
  const crossed = base.replace('# END repo-specific path_filters', '# END repo-specific reviews');
  const result = check(base, crossed);
  assert.equal(result.ok, false);
  assert.match(result.message, /closes region "path_filters"/);
});

test('an END marker with a numeric suffix names a different region', () => {
  const crossed = base.replace('# END repo-specific reviews', '# END repo-specific reviews2');
  const result = check(base, crossed);
  assert.equal(result.ok, false);
  assert.match(
    result.message,
    /"# END repo-specific reviews2" at line \d+ closes region "reviews"/
  );
});

test('a region name with a numeric suffix is distinct from its prefix', () => {
  const renamed = base
    .replace('# BEGIN repo-specific reviews', '# BEGIN repo-specific reviews2')
    .replace('# END repo-specific reviews', '# END repo-specific reviews2 (details (optional))');
  assert.equal(check(renamed, renamed).ok, true);
  const result = check(base, renamed);
  assert.equal(result.ok, false);
  assert.match(result.message, /actual: .*reviews2/);
});

test('malformed marker suffixes fail', () => {
  for (const [marker, replacement] of [
    ['# BEGIN repo-specific reviews', '# BEGIN repo-specific reviews-extra'],
    ['# END repo-specific reviews', '# END repo-specific reviews extra'],
    ['# END repo-specific reviews', '# END repo-specific reviews (unfinished'],
    ['# END repo-specific reviews', '# END repo-specific reviews (details) extra (more)'],
    ['# END repo-specific path_instructions', '# END repo-specific 123'],
    ['# END repo-specific path_filters', '# END repo-specificpath_filters'],
    ['# BEGIN repo-specific reviews', '# BEGIN repo-specificreviews'],
  ]) {
    const result = check(base, base.replace(marker, replacement));
    assert.equal(result.ok, false, replacement);
    assert.match(result.message, /invalid region marker at line \d+/);
  }
});

test('a named region cannot be closed by an anonymous legacy marker', () => {
  for (const name of ['path_filters', 'path_instructions']) {
    const crossed = base.replace(`# END repo-specific ${name}`, '# END repo-specific');
    const result = check(base, crossed);
    assert.equal(result.ok, false);
    assert.match(result.message, /closes region/);
  }
});

test('an addition outside the marked region fails', () => {
  const drifted = base.replace('  poem: false', '  poem: true');
  assert.equal(check(base, drifted).ok, false);
});

test('a copy without markers fails', () => {
  const stripped = base.replace(/^ *# (BEGIN|END) repo-specific.*\n/gm, '');
  assert.equal(check(base, stripped).ok, false);
});

test('CLI exits 0 on a clean copy and 1 on drift', () => {
  const dir = mkdtempSync(join(tmpdir(), 'drift-'));
  const good = join(dir, 'good.yaml');
  const bad = join(dir, 'bad.yaml');
  writeFileSync(good, withExtra(base));
  writeFileSync(bad, base.replace('drafts: false', 'drafts: true'));
  assert.equal(spawnSync('node', [script, good, basePath]).status, 0);
  assert.equal(spawnSync('node', [script, bad, basePath]).status, 1);
});
