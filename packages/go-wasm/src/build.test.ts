// buildGoWasm with a stub `go`, then once with the real toolchain when it is on PATH.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { runInThisContext } from 'node:vm';
import { describe, expect, it } from 'vitest';

import { buildGoWasm, type GoRunner } from './build.ts';
import { isString } from './guards.ts';
import { loadGoWasm } from './loader.ts';
import { integrityOf, isWasmManifest } from './manifest.ts';

const WASM = new TextEncoder().encode('\0asm-stub');
const GLUE = 'globalThis.Go = class {};\n';

interface Call {
  args: readonly string[];
  env: Record<string, string>;
}

async function stubToolchain(): Promise<{ go: GoRunner; calls: Call[]; root: string }> {
  const root = await mkdtemp(join(tmpdir(), 'go-wasm-build-'));
  const goRoot = join(root, 'goroot');
  await mkdir(join(goRoot, 'lib', 'wasm'), { recursive: true });
  await writeFile(join(goRoot, 'lib', 'wasm', 'wasm_exec.js'), GLUE);
  const calls: Call[] = [];
  const go: GoRunner = (args, _cwd, env) => {
    calls.push({ args, env });
    if (args.join(' ') === 'env GOVERSION') return 'go1.27.4';
    if (args.join(' ') === 'env GOROOT') return goRoot;
    const output = args[args.indexOf('-o') + 1];
    if (args[0] !== 'build' || output === undefined)
      throw new Error(`unexpected go ${args.join(' ')}`);
    writeFileSync(output, WASM);
    return '';
  };
  return { go, calls, root };
}

describe('buildGoWasm', () => {
  it('builds for js/wasm, copies wasm_exec.js and writes a manifest', async () => {
    const { go, calls, root } = await stubToolchain();
    const out = join(root, 'public', 'wasm');

    const manifest = await buildGoWasm({ package: './cmd/policy-wasm', out, go });

    const build = calls.find((call) => call.args[0] === 'build');
    expect(build?.env).toEqual({ GOOS: 'js', GOARCH: 'wasm' });
    expect(build?.args).toEqual([
      'build',
      '-trimpath',
      '-ldflags=-s -w',
      '-o',
      join(out, 'policy-wasm.wasm'),
      './cmd/policy-wasm',
    ]);
    expect(manifest).toEqual({
      goVersion: 'go1.27.4',
      wasm: { name: 'policy-wasm.wasm', bytes: WASM.length, integrity: await integrityOf(WASM) },
      wasmExec: {
        name: 'wasm_exec.js',
        bytes: GLUE.length,
        integrity: await integrityOf(new TextEncoder().encode(GLUE)),
      },
    });
    const written: unknown = JSON.parse(await readFile(join(out, 'go-wasm.json'), 'utf8'));
    expect(written).toEqual(manifest);
    expect(await readFile(join(out, 'wasm_exec.js'), 'utf8')).toBe(GLUE);
  });

  it('takes a module name and a manifest name', async () => {
    const { go, root } = await stubToolchain();

    const manifest = await buildGoWasm({
      package: '.',
      out: root,
      name: 'app.wasm',
      manifest: 'build-info.json',
      go,
    });

    expect(manifest.wasm.name).toBe('app.wasm');
    expect(isWasmManifest(JSON.parse(await readFile(join(root, 'build-info.json'), 'utf8')))).toBe(
      true
    );
  });

  it.each([
    { name: 'the module and the manifest', options: { name: 'go-wasm.json' } },
    { name: 'the module and wasm_exec.js', options: { name: 'wasm_exec.js' } },
    { name: 'the manifest and wasm_exec.js', options: { manifest: './wasm_exec.js' } },
  ])('refuses one file name for $name, before it builds', async ({ options }) => {
    const { go, calls, root } = await stubToolchain();

    const build = buildGoWasm({ package: './cmd/app', out: root, go, ...options });

    await expect(build).rejects.toThrow(/three different file names/);
    expect(calls).toEqual([]);
  });
});

function hasGo(): boolean {
  try {
    execFileSync('go', ['version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

describe.runIf(hasGo())('buildGoWasm with the real toolchain', () => {
  it('builds a module the loader accepts with the manifest version and digest', async () => {
    const out = await mkdtemp(join(tmpdir(), 'go-wasm-real-'));
    const goModule = resolve(import.meta.dirname, '..', '..', '..', 'go');

    const manifest = await buildGoWasm({ package: './cmd/policy-wasm', dir: goModule, out });
    const wasmExec = join(out, manifest.wasmExec.name);
    runInThisContext(await readFile(wasmExec, 'utf8'), { filename: wasmExec });
    const module = await loadGoWasm({
      source: new Uint8Array(await readFile(join(out, manifest.wasm.name))),
      namespace: 'goWasmBuildTest',
      expectedGoVersion: manifest.goVersion,
      integrity: manifest.wasm.integrity,
    });

    expect(module.goVersion).toBe(manifest.goVersion);
    expect(() => module.call('checkGolangci', [42], isString)).toThrow(/bad_argument/);
    await module.close();
  }, 120_000);
});
