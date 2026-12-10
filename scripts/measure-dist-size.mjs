#!/usr/bin/env node
// Measures each package the way an app ships it: every public entry in one
// minified bundle, gzipped, with its dependencies left out. Each chart gets a
// row of its own, because an app that imports one chart ships only that chart.
// It also shows the contract a measure script must meet: see docs/measurement.md.
//
//   --build-dir  directory that holds the packages (default: packages)
//   --json       write the measurements to a file
//   --base       a --json file from the base commit; adds a "vs base" column
//   --markdown   write the table to a file
import console from 'node:console';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { gzipSync } from 'node:zlib';
import { buildSync } from 'esbuild';

const KB = 1024;

// A per-package ceiling for the self-test, not a tuned budget. A single
// ceiling on the total broke each time a package was added. On 2026-12-10 the
// largest package, charts, bundled to 20.3 kB, so 40 kB leaves room to grow and
// still fails one package that bloats.
const CEILING = 40 * KB;

// Ceilings for one chart imported on its own. A chart with no entry here gets
// DEFAULT_CHART_CEILING, so a new chart is measured from its first commit.
const DEFAULT_CHART_CEILING = 10 * KB;
const CHART_CEILINGS = new Map([
  ['AreaChart', 3 * KB],
  ['DepthChart', 3 * KB],
  ['LineChart', 3 * KB],
  ['PriceChart', 5 * KB],
  ['SeriesChart', 6 * KB],
  ['Sparkline', 3 * KB],
  ['StockToFlowChart', 6 * KB],
]);

function formatBytes(bytes) {
  return `${(bytes / 1024).toFixed(1)} kB`;
}

function bundle(source, resolveDir) {
  const { metafile, outputFiles } = buildSync({
    stdin: { contents: source, resolveDir },
    bundle: true,
    minify: true,
    format: 'esm',
    platform: 'neutral',
    packages: 'external',
    metafile: true,
    write: false,
    logLevel: 'silent',
  });
  const [output] = Object.values(metafile.outputs);
  return { size: gzipSync(outputFiles[0].contents).byteLength, exports: output.exports };
}

function jsTargets(value) {
  if (typeof value === 'string') return value.endsWith('.js') ? [value] : [];
  if (typeof value !== 'object' || value === null) return [];
  return Object.values(value).flatMap(jsTargets);
}

/** Every built JavaScript file the package exposes through "exports" or "bin". */
function entryFiles(manifest) {
  return [...new Set([...jsTargets(manifest.exports), ...jsTargets(manifest.bin)])];
}

function row(name, size, budget) {
  return { name, size, budget, status: size <= budget ? 'PASS' : 'FAIL' };
}

function chartRows(packageDir, manifest) {
  const [entry] = jsTargets(manifest.exports?.['./react']);
  if (!entry) return [];
  const all = bundle(`export * from ${JSON.stringify(entry)};`, packageDir);
  return all.exports
    .filter((name) => /^[A-Z].*Chart$|^Sparkline$/.test(name))
    .sort()
    .map((name) => {
      const { size } = bundle(`export { ${name} } from ${JSON.stringify(entry)};`, packageDir);
      return row(`charts: ${name}`, size, CHART_CEILINGS.get(name) ?? DEFAULT_CHART_CEILING);
    });
}

function packageRows(buildDir, name) {
  const packageDir = join(buildDir, name);
  const manifest = JSON.parse(readFileSync(join(packageDir, 'package.json'), 'utf8'));
  const files = entryFiles(manifest);
  if (files.length === 0) return [];
  const source = files
    .map((file, index) => `export * as entry${index} from ${JSON.stringify(file)};`)
    .join('\n');
  const total = row(name, bundle(source, packageDir).size, CEILING);
  return name === 'charts' ? [total, ...chartRows(packageDir, manifest)] : [total];
}

/** One row per built package, sorted by name, then one row per chart. */
export function measure(buildDir) {
  return readdirSync(buildDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((name) =>
      ['dist', 'package.json'].every((path) => existsSync(join(buildDir, name, path)))
    )
    .sort()
    .flatMap((name) => packageRows(buildDir, name));
}

function isMeasurement(value) {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof value.name === 'string' &&
    typeof value.size === 'number'
  );
}

export function readBase(file) {
  const parsed = JSON.parse(readFileSync(file, 'utf8'));
  if (!Array.isArray(parsed)) throw new Error(`${file} is not a list of measurements`);
  return new Map(parsed.filter(isMeasurement).map((row) => [row.name, row.size]));
}

function baseCell(baseSizes, row) {
  const base = baseSizes.get(row.name);
  if (base === undefined) return 'new';
  const diff = row.size - base;
  if (diff === 0) return 'no change';
  return `${diff > 0 ? '+' : '-'}${formatBytes(Math.abs(diff))}`;
}

export function renderTable(rows, baseSizes) {
  const lines = baseSizes
    ? ['| Measured | JS (gz) | vs base | Budget | Status |', '| --- | ---: | ---: | ---: | :---: |']
    : ['| Measured | JS (gz) | Budget | Status |', '| --- | ---: | ---: | :---: |'];
  for (const row of rows) {
    const base = baseSizes ? ` ${baseCell(baseSizes, row)} |` : '';
    lines.push(
      `| ${row.name} | ${formatBytes(row.size)} |${base} ${formatBytes(row.budget)} | ${row.status} |`
    );
  }
  return lines.join('\n');
}

function main() {
  const { values } = parseArgs({
    options: {
      'build-dir': { type: 'string', default: 'packages' },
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

  if (rows.some((row) => row.status === 'FAIL')) {
    console.error('Over budget.');
    process.exitCode = 1;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main();
}
