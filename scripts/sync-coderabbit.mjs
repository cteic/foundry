#!/usr/bin/env node
import console from 'node:console';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

import { BEGIN, END, parseRegions } from './coderabbit-regions.mjs';

function normalise(text) {
  return text.replace(/\r\n/g, '\n').trimEnd() + '\n';
}

export function extractRegions(text) {
  const lines = normalise(text).split('\n');
  const content = new Map();
  for (const region of parseRegions(lines)) {
    content.set(region.name, lines.slice(region.begin + 1, region.end));
  }
  return content;
}

export function sync(baseText, repoText) {
  const baseLines = normalise(baseText).split('\n');
  const baseRegions = parseRegions(baseLines);
  if (baseRegions.length === 0) throw new Error(`base has no "${BEGIN}" and "${END}" markers`);
  const repoRegions = repoText === null ? new Map() : extractRegions(repoText);
  if (repoText !== null && repoRegions.size === 0) {
    throw new Error(
      'Existing config has no repo-specific markers; create a separate starter config and move the local rules into it before replacing this file.'
    );
  }
  const lines = [];
  const defaulted = [];
  let keptLines = 0;
  let cursor = 0;
  for (const region of baseRegions) {
    lines.push(...baseLines.slice(cursor, region.begin + 1));
    const kept = repoRegions.get(region.name);
    if (kept) {
      lines.push(...kept);
      keptLines += kept.length;
    } else {
      lines.push(...baseLines.slice(region.begin + 1, region.end));
      if (repoRegions.size > 0) defaulted.push(region.name);
    }
    cursor = region.end;
  }
  lines.push(...baseLines.slice(cursor));
  const baseNames = new Set(baseRegions.map((region) => region.name));
  return {
    text: lines.join('\n'),
    keptRegion: repoRegions.size > 0,
    keptLines,
    defaulted,
    dropped: [...repoRegions.keys()].filter((name) => !baseNames.has(name)),
  };
}

function main() {
  const target = resolve(process.argv[2] ?? '.coderabbit.yaml');
  const here = dirname(fileURLToPath(import.meta.url));
  const basePath = resolve(process.argv[3] ?? resolve(here, '../coderabbit/base.yaml'));
  const current = existsSync(target) ? readFileSync(target, 'utf8') : null;
  const result = sync(readFileSync(basePath, 'utf8'), current);
  if (current !== null && normalise(current) === result.text) {
    console.log(`unchanged: ${target} already matches the base`);
    return;
  }
  writeFileSync(target, result.text);
  if (result.dropped.length > 0) {
    console.warn(`  dropped regions the base no longer has: ${result.dropped.join(', ')}`);
  }
  if (current === null) {
    console.log(`created: ${target} from the base`);
  } else {
    console.log(`updated: ${target} from the base, kept ${result.keptLines} repo-specific lines`);
    if (result.defaulted.length > 0) {
      console.log(`  new regions filled from the base: ${result.defaulted.join(', ')}`);
    }
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    console.error(`sync-coderabbit: ${error.message}`);
    process.exitCode = 1;
  }
}
