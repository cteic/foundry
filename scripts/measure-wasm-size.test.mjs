import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { measure, readBase, renderTable } from './measure-wasm-size.mjs';

function buildDir(files) {
  const dir = mkdtempSync(join(tmpdir(), 'wasm-size-'));
  for (const [name, bytes] of Object.entries(files)) writeFileSync(join(dir, name), bytes);
  return dir;
}

// Random bytes do not compress, so brotli stays close to raw.
function incompressible(length) {
  return randomBytes(length);
}

test('passes a file inside both budgets and ignores other files', () => {
  const dir = buildDir({ 'a.wasm': new Uint8Array(1000), 'wasm_exec.js': 'x' });
  const rows = measure(dir, { 'a.wasm': { raw: 2000, brotli: 500 } });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].raw, 1000);
  assert.equal(rows[0].status, 'PASS');
});

test('fails a file over its raw budget even when it compresses well', () => {
  const dir = buildDir({ 'a.wasm': new Uint8Array(5000) });
  const [row] = measure(dir, { 'a.wasm': { raw: 4000, brotli: 4000 } });
  assert.ok(row.brotli < 100);
  assert.equal(row.status, 'FAIL');
});

test('fails a file over its brotli budget', () => {
  const dir = buildDir({ 'a.wasm': incompressible(4000) });
  const [row] = measure(dir, { 'a.wasm': { raw: 10_000, brotli: 1000 } });
  assert.equal(row.status, 'FAIL');
});

test('fails a file with no budget, so a new module cannot skip the check', () => {
  const dir = buildDir({ 'new.wasm': new Uint8Array(10) });
  const [row] = measure(dir, {});
  assert.equal(row.status, 'FAIL');
  assert.match(renderTable([row], null), /none: add one to BUDGETS/);
});

test('shows the brotli change against the base', () => {
  const dir = buildDir({ 'a.wasm': incompressible(3000) });
  const rows = measure(dir, { 'a.wasm': { raw: 10_000, brotli: 10_000 } });
  const baseFile = join(dir, 'base.json');
  writeFileSync(baseFile, JSON.stringify([{ name: 'a.wasm', brotli: rows[0].brotli - 1024 }]));
  assert.match(renderTable(rows, readBase(baseFile)), /\+1\.0 kB/);
});
