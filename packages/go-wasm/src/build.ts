import { execFileSync } from 'node:child_process';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';

import {
  DEFAULT_MANIFEST_NAME,
  integrityOf,
  type ManifestFile,
  type WasmManifest,
} from './manifest.ts';
import { findWasmExec } from './node.ts';

/** Runs `go` with `args` in `cwd` and returns its trimmed stdout. */
export type GoRunner = (
  args: readonly string[],
  cwd: string,
  env: Record<string, string>
) => string;

export interface BuildGoWasmOptions {
  /** The Go package to build, for example `./cmd/app`. Resolved in `dir`. */
  package: string;
  /** Directory that holds the Go module. Default: the current directory. */
  dir?: string;
  /** Output directory for the module, `wasm_exec.js` and the manifest. */
  out: string;
  /** File name of the module. Default: the last part of `package`, plus `.wasm`. */
  name?: string;
  /** File name of the manifest. Default: `go-wasm.json`. */
  manifest?: string;
  /** Runs `go`. Default: the `go` command on PATH. Tests pass a stub. */
  go?: GoRunner;
}

/**
 * -trimpath drops local paths, so the build is the same on every machine. -s -w drop the
 * symbol table and DWARF, which a browser never reads.
 */
const RELEASE_FLAGS = ['-trimpath', '-ldflags=-s -w'];

const WASM_EXEC_NAME = 'wasm_exec.js';

function runGo(args: readonly string[], cwd: string, env: Record<string, string>): string {
  return execFileSync('go', args, {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, ...env },
  }).trim();
}

/** Describes one written file for the manifest. */
export async function describeFile(dir: string, name: string): Promise<ManifestFile> {
  const bytes = await readFile(join(dir, name));
  return { name, bytes: bytes.byteLength, integrity: await integrityOf(new Uint8Array(bytes)) };
}

function defaultName(goPackage: string): string {
  const last = basename(goPackage);
  return `${last === '.' || last === '' ? 'main' : last}.wasm`;
}

/**
 * Builds a Go package with `GOOS=js GOARCH=wasm`, copies the `wasm_exec.js` from the same
 * toolchain next to it, and writes a manifest with the Go version, sizes and digests.
 * Returns the manifest.
 */
export async function buildGoWasm(options: BuildGoWasmOptions): Promise<WasmManifest> {
  const go = options.go ?? runGo;
  const dir = resolve(options.dir ?? '.');
  const out = resolve(options.out);
  const wasmName = options.name ?? defaultName(options.package);
  const manifestName = options.manifest ?? DEFAULT_MANIFEST_NAME;
  assertDistinctOutputs(out, [wasmName, WASM_EXEC_NAME, manifestName]);
  await mkdir(out, { recursive: true });

  const goVersion = go(['env', 'GOVERSION'], dir, {});
  const goRoot = go(['env', 'GOROOT'], dir, {});
  go(['build', ...RELEASE_FLAGS, '-o', join(out, wasmName), options.package], dir, {
    GOOS: 'js',
    GOARCH: 'wasm',
  });
  await copyFile(findWasmExec(goRoot), join(out, WASM_EXEC_NAME));

  const manifest: WasmManifest = {
    goVersion,
    wasm: await describeFile(out, wasmName),
    wasmExec: await describeFile(out, WASM_EXEC_NAME),
  };
  await writeFile(join(out, manifestName), `${JSON.stringify(manifest, null, 2)}\n`);
  return manifest;
}

function assertDistinctOutputs(out: string, names: readonly string[]) {
  const paths = names.map((name) => resolve(out, name));
  const repeated = names.find((_name, index) => paths.indexOf(paths[index] ?? '') !== index);
  if (repeated !== undefined) {
    throw new Error(
      `The module, wasm_exec.js and the manifest need three different file names, but ${repeated} is used twice.`
    );
  }
}
