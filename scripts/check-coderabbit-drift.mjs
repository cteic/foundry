#!/usr/bin/env node
import console from 'node:console';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

import { BEGIN, END, parseRegions } from './coderabbit-regions.mjs';

function normalise(text) {
  return (
    text
      .replace(/\r\n/g, '\n')
      .replace(/[ \t]+$/gm, '')
      .trimEnd() + '\n'
  );
}

// Replaces each region's content with one canonical BEGIN and END pair, so the
// comparison checks that every region exists and ignores what is inside it.
export function stripRegions(text) {
  const lines = normalise(text).split('\n');
  const out = [];
  let cursor = 0;
  for (const region of parseRegions(lines)) {
    out.push(...lines.slice(cursor, region.begin));
    out.push(`${BEGIN} ${region.name}`, `${END} ${region.name}`);
    cursor = region.end + 1;
  }
  out.push(...lines.slice(cursor));
  return out.join('\n');
}

export function firstDifference(base, repo) {
  const a = base.split('\n');
  const b = repo.split('\n');
  const length = Math.max(a.length, b.length);
  for (let i = 0; i < length; i += 1) {
    if (a[i] !== b[i]) {
      return { line: i + 1, expected: a[i] ?? '(end of file)', actual: b[i] ?? '(end of file)' };
    }
  }
  return null;
}

function regionNames(text) {
  return parseRegions(normalise(text).split('\n')).map((region) => region.name);
}

export function check(baseText, repoText) {
  let repoNames;
  try {
    repoNames = regionNames(repoText);
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : String(error) };
  }
  if (repoNames.length === 0) {
    return { ok: false, message: `missing "${BEGIN}" and "${END}" markers` };
  }
  const baseNames = regionNames(baseText);
  if (baseNames.join(',') !== repoNames.join(',')) {
    return {
      ok: false,
      message: `regions differ from the base, run sync-coderabbit.mjs\n  expected: ${baseNames.join(', ')}\n  actual:   ${repoNames.join(', ')}`,
    };
  }
  const diff = firstDifference(stripRegions(baseText), stripRegions(repoText));
  if (diff) {
    return {
      ok: false,
      message: `drift at line ${diff.line} outside the repo-specific regions\n  expected: ${diff.expected}\n  actual:   ${diff.actual}`,
    };
  }
  return { ok: true, message: 'matches base' };
}

function main() {
  const target = process.argv[2] ?? '.coderabbit.yaml';
  const here = dirname(fileURLToPath(import.meta.url));
  const basePath = resolve(process.argv[3] ?? resolve(here, '../coderabbit/base.yaml'));
  const result = check(readFileSync(basePath, 'utf8'), readFileSync(target, 'utf8'));
  if (result.ok) {
    console.log(`ok: ${target} ${result.message}`);
    return;
  }
  console.error(`drift: ${target}: ${result.message}`);
  process.exitCode = 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
