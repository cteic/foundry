import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { measure, readBase, renderTable } from './measure-dist-size.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const script = resolve(here, 'measure-dist-size.mjs');

function buildDir(source) {
  const dir = mkdtempSync(join(tmpdir(), 'measure-'));
  mkdirSync(join(dir, 'one', 'dist', 'nested'), { recursive: true });
  mkdirSync(join(dir, 'no-build'), { recursive: true });
  writeFileSync(join(dir, 'one', 'dist', 'index.js'), source);
  writeFileSync(join(dir, 'one', 'dist', 'nested', 'more.js'), source);
  writeFileSync(join(dir, 'one', 'dist', 'index.d.ts'), source);
  return dir;
}

test('gives each built package its own row and skips folders with no dist', () => {
  const rows = measure(buildDir('export const a = 1;\n'));
  assert.deepEqual(
    rows.map((row) => row.name),
    ['one']
  );
  assert.equal(rows[0].status, 'PASS');
  assert.ok(rows[0].size > 0);
  assert.deepEqual(measure(mkdtempSync(join(tmpdir(), 'measure-'))), []);
});

test('counts every .js file under a dist directory and nothing else', () => {
  const dir = buildDir('export const a = 1;\n');
  const [withNested] = measure(dir);
  writeFileSync(join(dir, 'one', 'dist', 'nested', 'more.js'), '');
  const [withoutNested] = measure(dir);
  assert.ok(withNested.size > withoutNested.size);
});

test('a second package is measured against its own ceiling, not a shared total', () => {
  const dir = buildDir('export const a = 1;\n');
  mkdirSync(join(dir, 'two', 'dist'), { recursive: true });
  writeFileSync(join(dir, 'two', 'dist', 'index.js'), 'export const b = 2;\n');
  const rows = measure(dir);
  assert.deepEqual(
    rows.map((row) => [row.name, row.status]),
    [
      ['one', 'PASS'],
      ['two', 'PASS'],
    ]
  );
});

test('fails a build over the ceiling', () => {
  const big = Array.from({ length: 40000 }, () => Math.random().toString(36)).join('');
  const [row] = measure(buildDir(big));
  assert.equal(row.status, 'FAIL');
});

test('the table gains a base column only when a base is given', () => {
  const rows = [{ name: 'All package JS', size: 2048, budget: 4096, status: 'PASS' }];
  assert.doesNotMatch(renderTable(rows, null), /vs base/);
  assert.match(renderTable(rows, new Map([['All package JS', 1024]])), /\+1\.0 kB/);
  assert.match(renderTable(rows, new Map([['All package JS', 2048]])), /no change/);
  assert.match(renderTable(rows, new Map()), /new/);
});

test('CLI writes the JSON and Markdown files and reads its own JSON as a base', () => {
  const dir = buildDir('export const a = 1;\n');
  const json = join(dir, 'size.json');
  const markdown = join(dir, 'size.md');
  const first = spawnSync('node', [script, '--build-dir', dir, '--json', json]);
  assert.equal(first.status, 0);
  assert.equal(readBase(json).size, 1);
  const second = spawnSync('node', [
    script,
    '--build-dir',
    dir,
    '--base',
    json,
    '--markdown',
    markdown,
  ]);
  assert.equal(second.status, 0);
  assert.match(readFileSync(markdown, 'utf8'), /no change/);
});
