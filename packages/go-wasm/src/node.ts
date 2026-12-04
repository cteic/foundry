import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runInThisContext } from 'node:vm';

import { GoRuntimeMissingError } from './errors.ts';

/**
 * Where `wasm_exec.js` sits inside GOROOT, newest layout first. Go 1.24 moved it from
 * `misc/wasm` to `lib/wasm`. See https://go.dev/doc/go1.24#wasm.
 */
const WASM_EXEC_PATHS = [
  ['lib', 'wasm', 'wasm_exec.js'],
  ['misc', 'wasm', 'wasm_exec.js'],
];

/** Returns GOROOT of the `go` command on PATH, which must be the toolchain that built the module. */
export function findGoRoot(): string {
  return execFileSync('go', ['env', 'GOROOT'], { encoding: 'utf8' }).trim();
}

/** Returns `go env GOVERSION`, for `expectedGoVersion`. */
export function findGoVersion(): string {
  return execFileSync('go', ['env', 'GOVERSION'], { encoding: 'utf8' }).trim();
}

/** Finds `wasm_exec.js` inside a GOROOT, or throws naming the paths it tried. */
export function findWasmExec(goRoot: string): string {
  const candidates = WASM_EXEC_PATHS.map((parts) => join(goRoot, ...parts));
  const found = candidates.find((candidate) => existsSync(candidate));
  if (found === undefined) {
    throw new Error(`wasm_exec.js not found. Tried: ${candidates.join(', ')}`);
  }
  return found;
}

/**
 * Runs `wasm_exec.js` from a GOROOT in this Node process, which defines `globalThis.Go`.
 * Node 24 already has the `crypto`, `performance` and `TextEncoder` globals it needs.
 */
export function loadWasmExec(goRoot: string = findGoRoot()): void {
  const file = findWasmExec(goRoot);
  runInThisContext(readFileSync(file, 'utf8'), { filename: file });
  if (typeof Reflect.get(globalThis, 'Go') !== 'function') throw new GoRuntimeMissingError();
}
