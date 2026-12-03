#!/usr/bin/env node
// Measures every .wasm file in a build directory: raw, gzip and brotli. It
// meets the measure script contract in docs/measurement.md, so the Bundle size
// workflow can run it, and it fails when a file breaks its budget.
//
// Raw size has its own budget because some hosts cap each file before
// compression: Cloudflare Pages and Workers static assets refuse any single
// file over 25 MiB. docs/go-wasm.md has the sources.
//
//   --build-dir  directory that holds the .wasm files (default: packages/go-wasm/testdata)
//   --json       write the measurements to a file
//   --base       a --json file from the base commit; adds a "vs base" column
//   --markdown   write the table to a file
import console from 'node:console';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';

// Measured 2026-12-02 with Go 1.27.4, `node packages/go-wasm/scripts/build-wasm.mjs`,
// the same bytes on three builds. Each budget is about 8% over the measurement.
export const BUDGETS = {
  'policy.wasm': { raw: 4_300_000, brotli: 900_000 },
  'policy-wasi.wasm': { raw: 4_300_000, brotli: 900_000 },
};

function formatBytes(bytes) {
  return `${(bytes / 1024).toFixed(1)} kB`;
}

export function compressedSizes(bytes) {
  return {
    gzip: gzipSync(bytes, { level: 9 }).byteLength,
    brotli: brotliCompressSync(bytes, {
      params: { [constants.BROTLI_PARAM_QUALITY]: constants.BROTLI_MAX_QUALITY },
    }).byteLength,
  };
}

export function measure(buildDir, budgets = BUDGETS) {
  const files = readdirSync(buildDir)
    .filter((name) => name.endsWith('.wasm'))
    .sort();
  return files.map((name) => {
    const bytes = readFileSync(join(buildDir, name));
    const budget = budgets[name];
    const sizes = { raw: bytes.byteLength, ...compressedSizes(bytes) };
    const isOver = budget === undefined || sizes.raw > budget.raw || sizes.brotli > budget.brotli;
    return {
      name,
      size: sizes.brotli,
      ...sizes,
      budget: budget ?? null,
      status: isOver ? 'FAIL' : 'PASS',
    };
  });
}

export function readBase(file) {
  const parsed = JSON.parse(readFileSync(file, 'utf8'));
  if (!Array.isArray(parsed)) throw new Error(`${file} is not a list of measurements`);
  return new Map(
    parsed
      .filter((row) => typeof row?.name === 'string' && typeof row?.brotli === 'number')
      .map((row) => [row.name, row.brotli])
  );
}

function budgetCell(budget) {
  if (budget === null) return 'none: add one to BUDGETS';
  return `${formatBytes(budget.raw)} raw, ${formatBytes(budget.brotli)} br`;
}

function baseCell(baseSizes, row) {
  const base = baseSizes.get(row.name);
  if (base === undefined) return 'new';
  const diff = row.brotli - base;
  if (diff === 0) return 'no change';
  return `${diff > 0 ? '+' : '-'}${formatBytes(Math.abs(diff))}`;
}

export function renderTable(rows, baseSizes) {
  const vsBase = baseSizes ? ' vs base (br) |' : '';
  const lines = [
    `| File | Raw | gzip | brotli |${vsBase} Budget | Status |`,
    `| --- | ---: | ---: | ---: |${baseSizes ? ' ---: |' : ''} --- | :---: |`,
  ];
  for (const row of rows) {
    const base = baseSizes ? ` ${baseCell(baseSizes, row)} |` : '';
    lines.push(
      `| ${row.name} | ${formatBytes(row.raw)} | ${formatBytes(row.gzip)} | ${formatBytes(row.brotli)} |${base} ${budgetCell(row.budget)} | ${row.status} |`
    );
  }
  return lines.join('\n');
}

function main() {
  const { values } = parseArgs({
    options: {
      'build-dir': { type: 'string', default: 'packages/go-wasm/testdata' },
      json: { type: 'string' },
      base: { type: 'string' },
      markdown: { type: 'string' },
    },
  });
  const rows = measure(resolve(values['build-dir']));
  const table = renderTable(rows, values.base ? readBase(values.base) : null);
  console.log(table);
  if (values.json) writeFileSync(values.json, `${JSON.stringify(rows, null, 2)}\n`);
  if (values.markdown) writeFileSync(values.markdown, `${table}\n`);
  if (rows.length === 0) {
    console.error(`No .wasm files in ${values['build-dir']}.`);
    process.exitCode = 1;
    return;
  }
  if (rows.some((row) => row.status === 'FAIL')) {
    console.error('Over budget, or a .wasm file has no budget.');
    process.exitCode = 1;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main();
}
