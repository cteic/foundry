#!/usr/bin/env node
// Builds the Go baseline check (go/cmd/policy-wasm and go/cmd/policy-wasi) to
// WebAssembly for this package's tests, and copies the matching wasm_exec.js.
// The output goes to packages/go-wasm/testdata, which git ignores: built
// binaries are never committed.
//
//   --out  output directory (default: packages/go-wasm/testdata)
import { execFileSync } from 'node:child_process';
import console from 'node:console';
import { copyFileSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const packageDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const goModuleDir = resolve(packageDir, '..', '..', 'go');

// -trimpath drops local paths, so the build is the same on every machine.
// -s -w drop the symbol table and DWARF, which a browser never reads.
const RELEASE_FLAGS = ['-trimpath', '-ldflags=-s -w'];

export const targets = [
  { file: 'policy.wasm', goos: 'js', pkg: './cmd/policy-wasm', flags: [] },
  {
    file: 'policy-wasi.wasm',
    goos: 'wasip1',
    pkg: './cmd/policy-wasi',
    flags: ['-buildmode=c-shared'],
  },
];

function go(args, env = {}) {
  return execFileSync('go', args, {
    cwd: goModuleDir,
    encoding: 'utf8',
    env: { ...process.env, GOFLAGS: '-mod=readonly', ...env },
  }).trim();
}

export function findWasmExec(goRoot) {
  for (const parts of [
    ['lib', 'wasm', 'wasm_exec.js'],
    ['misc', 'wasm', 'wasm_exec.js'],
  ]) {
    const file = join(goRoot, ...parts);
    if (existsSync(file)) return file;
  }
  throw new Error(`wasm_exec.js not found under ${goRoot}`);
}

function main() {
  const { values } = parseArgs({
    options: { out: { type: 'string', default: join(packageDir, 'testdata') } },
  });
  const out = resolve(values.out);
  mkdirSync(out, { recursive: true });
  for (const target of targets) {
    go(['build', ...RELEASE_FLAGS, ...target.flags, '-o', join(out, target.file), target.pkg], {
      GOOS: target.goos,
      GOARCH: 'wasm',
    });
    console.log(`built ${target.file} (GOOS=${target.goos})`);
  }
  // A toolchain Go downloaded itself is read-only, and so is the last copy made from it.
  rmSync(join(out, 'wasm_exec.js'), { force: true });
  copyFileSync(findWasmExec(go(['env', 'GOROOT'])), join(out, 'wasm_exec.js'));
  writeFileSync(join(out, 'go-version.txt'), `${go(['env', 'GOVERSION'])}\n`);
  console.log(`copied wasm_exec.js to ${out}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main();
}
