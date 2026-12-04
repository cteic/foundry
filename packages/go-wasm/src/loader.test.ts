// Loads a real Go WebAssembly build. The suite needs `go` on PATH: it builds
// go/cmd/policy-wasm with scripts/build-wasm.mjs before it runs, and skips
// with a reason when Go is missing. The unit tests at the bottom need no Go.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { runInThisContext } from 'node:vm';
import { WASI } from 'node:wasi';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';

import { GoCallError, GoRuntimeMissingError, GoVersionMismatchError } from './errors.ts';
import { isArrayOf, isBoolean, isCallable, isRecord, isString } from './guards.ts';
import { assertImportsProvided } from './instantiate.ts';
import { loadGoWasm, type GoWasmModule } from './loader.ts';

const packageDir = resolve(import.meta.dirname, '..');
const testdata = join(packageDir, 'testdata');
const baselineText = readFileSync(resolve(packageDir, '..', '..', 'go', '.golangci.yml'), 'utf8');

function hasGo(): boolean {
  try {
    execFileSync('go', ['version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

interface Finding {
  rule: string;
  file: string;
  message: string;
}

interface PolicyReport {
  pass: boolean;
  findings: Finding[];
}

function isFinding(value: unknown): value is Finding {
  return isRecord(value) && isString(value.rule) && isString(value.file) && isString(value.message);
}

const isFindings = isArrayOf(isFinding);

function isPolicyReport(value: unknown): value is PolicyReport {
  return isRecord(value) && isBoolean(value.pass) && isFindings(value.findings);
}

// A copy, so the bytes sit in a plain ArrayBuffer as BufferSource requires.
function wasmBytes(): Uint8Array<ArrayBuffer> {
  return new Uint8Array(readFileSync(join(testdata, 'policy.wasm')));
}

let namespaceCount = 0;
function nextNamespace(): string {
  namespaceCount += 1;
  return `goPolicyTest${String(namespaceCount)}`;
}

describe.runIf(hasGo())('loadGoWasm with a real Go build', () => {
  const open: GoWasmModule[] = [];
  let goVersion: string;

  async function load(source: Parameters<typeof loadGoWasm>[0]['source']): Promise<GoWasmModule> {
    const module = await loadGoWasm({
      source,
      namespace: nextNamespace(),
      expectedGoVersion: goVersion,
    });
    open.push(module);
    return module;
  }

  beforeAll(() => {
    execFileSync('node', [join(packageDir, 'scripts', 'build-wasm.mjs')], { stdio: 'inherit' });
    const wasmExec = join(testdata, 'wasm_exec.js');
    runInThisContext(readFileSync(wasmExec, 'utf8'), { filename: wasmExec });
    goVersion = readFileSync(join(testdata, 'go-version.txt'), 'utf8').trim();
  }, 120_000);

  afterEach(async () => {
    await Promise.all(open.splice(0).map((module) => module.close()));
  });

  it('resolves once Go is ready and reports the Go version', async () => {
    const module = await load(wasmBytes());
    expect(module.goVersion).toBe(goVersion);
    expect(module.timing.totalMs).toBeGreaterThan(0);
  });

  it('passes the baseline itself', async () => {
    const module = await load(wasmBytes());
    expect(module.call('checkGolangci', [baselineText], isPolicyReport)).toEqual({
      pass: true,
      findings: [],
    });
  });

  it('returns typed findings for a weakened config', async () => {
    const module = await load(wasmBytes());
    const report = module.call(
      'checkGolangci',
      ["version: '2'\nlinters:\n  default: all\n"],
      isPolicyReport
    );
    expect(report.pass).toBe(false);
    expect(report.findings.map((finding) => finding.rule)).toContain('modules-download-mode');
  });

  it.each([
    ['parse_error', ['version: [']],
    ['bad_argument', [42]],
    ['bad_argument', []],
  ])('maps a Go error to GoCallError with code %s', async (code, args) => {
    const module = await load(wasmBytes());
    expect(() => module.call('checkGolangci', args, isPolicyReport)).toThrow(
      expect.objectContaining({ name: 'GoCallError', code })
    );
  });

  it('rejects a value its guard does not accept', async () => {
    const module = await load(wasmBytes());
    expect(() => module.call('checkGolangci', [baselineText], isString)).toThrow(
      expect.objectContaining({ code: 'bad_result' })
    );
  });

  it('rejects a function the Go side never registered', async () => {
    const module = await load(wasmBytes());
    expect(() => module.call('missing', [], isString)).toThrow(
      expect.objectContaining({ code: 'not_found' })
    );
  });

  it('falls back to buffering when the server sends the wrong MIME type', async () => {
    const response = new Response(wasmBytes(), {
      headers: { 'content-type': 'application/octet-stream' },
    });
    const module = await load(response);
    expect(module.call('checkGolangci', [baselineText], isPolicyReport).pass).toBe(true);
  });

  it('streams a response served as application/wasm', async () => {
    const response = Promise.resolve(
      new Response(wasmBytes(), { headers: { 'content-type': 'application/wasm' } })
    );
    const module = await load(response);
    expect(module.goVersion).toMatch(/^go1\./);
  });

  it('rejects an unexpected Go version', async () => {
    const namespace = nextNamespace();
    await expect(
      loadGoWasm({ source: wasmBytes(), namespace, expectedGoVersion: 'go1.20.0' })
    ).rejects.toBeInstanceOf(GoVersionMismatchError);
  });

  it('shuts Go down, removes the namespace and refuses later calls', async () => {
    const namespace = nextNamespace();
    const module = await loadGoWasm({ source: wasmBytes(), namespace });
    await module.close();
    await module.close();
    expect(Reflect.has(globalThis, namespace)).toBe(false);
    expect(() => module.call('checkGolangci', [baselineText], isPolicyReport)).toThrow(GoCallError);
  });

  it('runs the wasip1 reactor build with no JavaScript glue', async () => {
    const wasi = new WASI({ version: 'preview1' });
    const { instance } = await WebAssembly.instantiate(
      new Uint8Array(readFileSync(join(testdata, 'policy-wasi.wasm'))),
      { wasi_snapshot_preview1: wasi.wasiImport }
    );
    wasi.initialize(instance);
    const reactor = asReactor(instance.exports);
    function countFindings(text: string): unknown {
      const bytes = new TextEncoder().encode(text);
      const pointer = reactor.alloc(bytes.length);
      new Uint8Array(reactor.memory.buffer, pointer, bytes.length).set(bytes);
      const count = reactor.check(pointer, bytes.length);
      reactor.free(pointer);
      return count;
    }
    expect(countFindings(baselineText)).toBe(0);
    expect(countFindings('version: [')).toBe(-1);
  });
});

interface Reactor {
  alloc: (size: number) => number;
  free: (pointer: number) => void;
  check: (pointer: number, length: number) => unknown;
  memory: WebAssembly.Memory;
}

function asReactor(exports: WebAssembly.Exports): Reactor {
  const { alloc, free, check_golangci: check, memory } = exports;
  if (!isCallable(alloc) || !isCallable(free) || !isCallable(check)) {
    throw new Error('the reactor is missing an export');
  }
  if (!(memory instanceof WebAssembly.Memory)) throw new Error('the reactor exports no memory');
  return {
    alloc(size) {
      const pointer: unknown = alloc(size);
      if (typeof pointer !== 'number') throw new Error('alloc returned no address');
      return pointer;
    },
    free(pointer) {
      free(pointer);
    },
    check(pointer, length): unknown {
      return check(pointer, length);
    },
    memory,
  };
}

describe('loader without Go', () => {
  it('throws GoRuntimeMissingError when wasm_exec.js was not loaded', async () => {
    const saved: unknown = Reflect.get(globalThis, 'Go');
    Reflect.deleteProperty(globalThis, 'Go');
    try {
      await expect(
        loadGoWasm({ source: new Uint8Array(), namespace: 'unused' })
      ).rejects.toBeInstanceOf(GoRuntimeMissingError);
    } finally {
      if (saved !== undefined) Reflect.set(globalThis, 'Go', saved);
    }
  });

  it('names every import the runtime does not provide', async () => {
    // A module that imports function "gojs"."runtime.wasmExit" with type () -> ().
    const bytes = Uint8Array.from([
      0x00,
      0x61,
      0x73,
      0x6d,
      0x01,
      0x00,
      0x00,
      0x00,
      0x01,
      0x04,
      0x01,
      0x60,
      0x00,
      0x00,
      0x02,
      0x19,
      0x01,
      0x04,
      ...new TextEncoder().encode('gojs'),
      0x10,
      ...new TextEncoder().encode('runtime.wasmExit'),
      0x00,
      0x00,
    ]);
    const module = await WebAssembly.compile(bytes);
    expect(() => {
      assertImportsProvided(module, { go: {} });
    }).toThrow(/gojs\.runtime\.wasmExit/);
    expect(() => {
      assertImportsProvided(module, { gojs: { 'runtime.wasmExit': () => undefined } });
    }).not.toThrow();
  });
});
