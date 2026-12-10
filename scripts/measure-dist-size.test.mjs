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

const SMALL = 'export const a = 1;\n';

function randomSource(name, length) {
  const text = Array.from({ length }, () => Math.random().toString(36)).join('');
  return `export const ${name} = ${JSON.stringify(text)};\n`;
}

function addPackage(dir, name, { manifest, files }) {
  const dist = join(dir, name, 'dist');
  mkdirSync(dist, { recursive: true });
  writeFileSync(join(dir, name, 'package.json'), JSON.stringify(manifest));
  for (const [file, source] of Object.entries(files)) writeFileSync(join(dist, file), source);
}

function buildDir(source) {
  const dir = mkdtempSync(join(tmpdir(), 'measure-'));
  mkdirSync(join(dir, 'no-build'), { recursive: true });
  addPackage(dir, 'one', {
    manifest: { exports: { '.': { types: './dist/index.d.ts', default: './dist/index.js' } } },
    files: { 'index.js': source, 'index.d.ts': source },
  });
  return dir;
}

function sizeOf(source) {
  return measure(buildDir(source))[0].size;
}

test('gives each built package its own row and skips folders with no dist', () => {
  const rows = measure(buildDir(SMALL));
  assert.deepEqual(
    rows.map((row) => row.name),
    ['one']
  );
  assert.equal(rows[0].status, 'PASS');
  assert.ok(rows[0].size > 0);
  assert.deepEqual(measure(mkdtempSync(join(tmpdir(), 'measure-'))), []);
});

test('comments and whitespace do not count', () => {
  assert.equal(sizeOf(`// ${randomSource('note', 200).trim()}\n\n\n${SMALL}`), sizeOf(SMALL));
});

test('leaves dependencies out of the bundle', () => {
  assert.ok(sizeOf("export { createElement } from 'react';\n") < 200);
});

test('counts every entry in exports and bin, and no file outside them', () => {
  const files = {
    'index.js': SMALL,
    'extra.js': randomSource('extra', 100),
    'cli.js': randomSource('cli', 100),
    'unused.js': randomSource('unused', 5000),
  };
  const sizeWith = (manifest) => {
    const dir = mkdtempSync(join(tmpdir(), 'measure-'));
    addPackage(dir, 'one', { manifest, files });
    return measure(dir)[0].size;
  };
  const index = sizeWith({ exports: './dist/index.js' });
  const withExtra = sizeWith({ exports: { '.': './dist/index.js', './extra': './dist/extra.js' } });
  const withBin = sizeWith({ exports: './dist/index.js', bin: { one: './dist/cli.js' } });
  assert.ok(index < 200);
  assert.ok(withExtra > index + 500);
  assert.ok(withBin > index + 500);
});

test('a second package is measured against its own ceiling, not a shared total', () => {
  const dir = buildDir(randomSource('big', 40000));
  addPackage(dir, 'two', {
    manifest: { exports: './dist/index.js' },
    files: { 'index.js': SMALL },
  });
  assert.deepEqual(
    measure(dir).map((row) => [row.name, row.status]),
    [
      ['one', 'FAIL'],
      ['two', 'PASS'],
    ]
  );
});

test('measures each chart on its own, against its own ceiling', () => {
  const dir = mkdtempSync(join(tmpdir(), 'measure-'));
  addPackage(dir, 'charts', {
    manifest: { exports: { './react': './dist/react.js' }, sideEffects: false },
    files: {
      'react.js':
        "export { LineChart } from './line.js';\nexport { NewChart } from './new.js';\nexport const Axis = 1;\n",
      'line.js': randomSource('LineChart', 800),
      'new.js': randomSource('NewChart', 400),
    },
  });
  const rows = measure(dir);
  assert.deepEqual(
    rows.map((row) => [row.name, row.budget / 1024, row.status]),
    [
      ['charts', 40, 'PASS'],
      ['charts: LineChart', 3, 'FAIL'],
      ['charts: NewChart', 10, 'PASS'],
    ]
  );
  assert.ok(rows[2].size < rows[0].size);
});

test('the table gains a base column only when a base is given', () => {
  const rows = [{ name: 'All package JS', size: 2048, budget: 4096, status: 'PASS' }];
  assert.doesNotMatch(renderTable(rows, null), /vs base/);
  assert.match(renderTable(rows, new Map([['All package JS', 1024]])), /\+1\.0 kB/);
  assert.match(renderTable(rows, new Map([['All package JS', 2048]])), /no change/);
  assert.match(renderTable(rows, new Map()), /new/);
});

test('CLI writes the JSON and Markdown files and reads its own JSON as a base', () => {
  const dir = buildDir(SMALL);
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
