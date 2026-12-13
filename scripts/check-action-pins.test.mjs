import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { checkRepo, findUnpinned } from './check-action-pins.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cli = join(root, 'scripts/check-action-pins.mjs');
const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';

function repoWith(workflow) {
  const dir = mkdtempSync(join(tmpdir(), 'action-pins-'));
  mkdirSync(join(dir, '.github/workflows'), { recursive: true });
  writeFileSync(join(dir, '.github/workflows/ci.yml'), workflow);
  return dir;
}

test('an action pinned to a full SHA passes', () => {
  assert.deepEqual(
    findUnpinned(`    steps:\n      - uses: actions/checkout@${sha} # v7.0.1\n`),
    []
  );
});

test('an action pinned to a tag fails', () => {
  assert.deepEqual(findUnpinned('      - uses: actions/checkout@v7\n'), [
    { line: 1, ref: 'actions/checkout@v7' },
  ]);
});

test('a branch, a short SHA and a quoted tag all fail', () => {
  const text = [
    'jobs:',
    '  a:',
    '    steps:',
    '      - uses: actions/checkout@main',
    '      - uses: actions/checkout@3d3c42e',
    "      - uses: 'actions/checkout@v7.0.1'",
    '  b:',
    '    uses: cteic/foundry/.github/workflows/checks.yml@dev',
  ].join('\n');
  assert.equal(findUnpinned(text).length, 4);
});

test('local paths pass, and a Docker image needs a digest', () => {
  const digest = 'a'.repeat(64);
  const text = [
    'jobs:',
    '  a:',
    '    uses: ./.github/workflows/checks.yml',
    '  b:',
    '    steps:',
    `      - uses: docker://alpine@sha256:${digest}`,
    '      - uses: docker://alpine:3.22',
  ].join('\n');
  assert.deepEqual(findUnpinned(text), [{ line: 7, ref: 'docker://alpine:3.22' }]);
});

test('quoted keys and flow mappings are checked too', () => {
  const text = [
    'steps:',
    "  - 'uses': actions/checkout@v7",
    '  - { uses: actions/setup-node@v7 }',
  ].join('\n');
  assert.deepEqual(findUnpinned(text), [
    { line: 2, ref: 'actions/checkout@v7' },
    { line: 3, ref: 'actions/setup-node@v7' },
  ]);
});

test('an alias that resolves to a tag fails at the alias', () => {
  const text = [
    'env:',
    '  CHECKOUT: &checkout actions/checkout@v7',
    'steps:',
    '  - uses: *checkout',
  ].join('\n');
  assert.deepEqual(findUnpinned(text), [{ line: 4, ref: 'actions/checkout@v7' }]);
});

test('a uses input under with is not an action', () => {
  const text = [
    'steps:',
    `  - uses: example/action@${sha}`,
    '    with:',
    '      uses: some-input@v1',
  ].join('\n');
  assert.deepEqual(findUnpinned(text), []);
});

test('a uses: line inside a run script is not an action', () => {
  const text = [
    'steps:',
    '  - run: |',
    '      echo "uses: example/action@v1"',
    '      uses: example/action@v1',
    '  - uses: actions/checkout@v7',
  ].join('\n');
  assert.deepEqual(findUnpinned(text), [{ line: 5, ref: 'actions/checkout@v7' }]);
});

test('a file that is not valid YAML throws', () => {
  assert.throws(() => findUnpinned('jobs:\n  a: [\n'), /not valid YAML/);
});

test('the CLI fails on a repo with a tag-pinned action and names the line', () => {
  const dir = repoWith('jobs:\n  a:\n    steps:\n      - uses: actions/setup-node@v7\n');
  const run = spawnSync('node', [cli, dir], { encoding: 'utf8' });
  assert.equal(run.status, 1);
  assert.match(
    run.stdout,
    /::error file=\.github\/workflows\/ci\.yml,line=4::actions\/setup-node@v7/
  );
});

test('the CLI passes on a repo where every action is pinned', () => {
  const dir = repoWith(`jobs:\n  a:\n    steps:\n      - uses: actions/checkout@${sha}\n`);
  const run = spawnSync('node', [cli, dir], { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stdout);
});

test('every workflow and action in this repo is pinned to a SHA', () => {
  assert.deepEqual(checkRepo(root), []);
});
