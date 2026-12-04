#!/usr/bin/env node
// Tests templates/marketing-site the way a new product uses it: copied out of
// this repo, installed on its own, with the @cteic packages from this commit
// rather than from npm. A preset change that breaks the template fails here
// before it is published.
//
//   node scripts/test-template.mjs              every check, end-to-end tests included
//   node scripts/test-template.mjs --skip-e2e   skip the browser tests
//   node scripts/test-template.mjs --keep       leave the copy on disk and print its path
import { execFileSync } from 'node:child_process';
import console from 'node:console';
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import process from 'node:process';
import { parseArgs } from 'node:util';

const ROOT = resolve(import.meta.dirname, '..');
const TEMPLATE = join(ROOT, 'templates', 'marketing-site');
const SKIPPED = new Set([
  'node_modules',
  'dist',
  '.astro',
  'dev-dist',
  'test-results',
  'playwright-report',
]);

const CHECKS = [
  ['install-policy'],
  ['format:check'],
  ['lint'],
  ['typecheck'],
  ['test'],
  ['build'],
  ['size'],
];

function sh(command, args, cwd) {
  console.log(`\n$ ${[command, ...args].join(' ')}`);
  execFileSync(command, args, { cwd, stdio: 'inherit', env: process.env });
}

function cteicDependencies(manifest) {
  return Object.keys(manifest.devDependencies ?? {}).filter((name) => name.startsWith('@cteic/'));
}

function pack(names, destination) {
  mkdirSync(destination, { recursive: true });
  const tarballs = new Map();
  for (const name of names) {
    const before = new Set(readdirSync(destination));
    sh('pnpm', ['--filter', name, 'pack', '--pack-destination', destination], ROOT);
    const created = readdirSync(destination).find((file) => !before.has(file));
    if (created === undefined) throw new Error(`pnpm pack wrote no tarball for ${name}`);
    tarballs.set(name, join(destination, created));
  }
  return tarballs;
}

function copyTemplate(destination) {
  cpSync(TEMPLATE, destination, {
    recursive: true,
    filter: (source) => !SKIPPED.has(source.split(/[\\/]/).at(-1) ?? ''),
  });
}

function pointAtTarballs(site, tarballs) {
  const file = join(site, 'package.json');
  const manifest = JSON.parse(readFileSync(file, 'utf8'));
  for (const [name, tarball] of tarballs) {
    manifest.devDependencies[name] = `file:${tarball}`;
  }
  writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`);
}

function runChecks(site, isE2eSkipped) {
  sh('pnpm', ['install'], site);
  for (const check of CHECKS) sh('pnpm', check, site);
  sh(
    'node',
    ['scripts/page-weight.mjs', '--build-dir', 'dist', '--json', 'page-weight.json'],
    site
  );
  readFileSync(join(site, 'dist', 'work', 'client', 'example', 'index.html'));
  if (isE2eSkipped) return;
  sh(
    'pnpm',
    ['exec', 'playwright', 'install', 'chromium', ...(process.env.CI ? ['--with-deps'] : [])],
    site
  );
  sh('pnpm', ['test:e2e'], site);
}

function main() {
  const { values } = parseArgs({
    options: { 'skip-e2e': { type: 'boolean' }, keep: { type: 'boolean' } },
  });
  const work = mkdtempSync(join(tmpdir(), 'marketing-site-'));
  const site = join(work, 'site');
  try {
    sh('pnpm', ['run', 'build'], ROOT);
    const manifest = JSON.parse(readFileSync(join(TEMPLATE, 'package.json'), 'utf8'));
    const tarballs = pack(cteicDependencies(manifest), join(work, 'packs'));
    copyTemplate(site);
    const nestedWork = join(site, 'src', 'content', 'work', 'client');
    mkdirSync(nestedWork, { recursive: true });
    cpSync(join(site, 'src', 'content', 'work', 'example.md'), join(nestedWork, 'example.md'));
    pointAtTarballs(site, tarballs);
    runChecks(site, values['skip-e2e'] === true);
    console.log('\ntemplates/marketing-site: every check passed.');
  } finally {
    if (values.keep === true) console.log(`\nKept the copy at ${site}`);
    else rmSync(work, { recursive: true, force: true });
  }
}

main();
