// Lifecycle paths a real Go build rarely takes: a timeout, an early exit, a
// crash, a version mismatch and concurrent close. A stub Go class stands in for
// wasm_exec.js, and the module is the smallest valid one: no imports, no code.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { GoExitError, GoIntegrityError, GoVersionMismatchError, GoWasmError } from './errors.ts';
import { isString } from './guards.ts';
import { loadGoWasm } from './loader.ts';
import { integrityOf } from './manifest.ts';

const EMPTY_MODULE = Uint8Array.from([0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00]);

type Behaviour = (namespace: Record<string, unknown>) => Promise<void>;

let behaviour: Behaviour = () => new Promise(() => undefined);
let shutdownCalls = 0;

class StubGo {
  argv: string[] = [];
  importObject: WebAssembly.Imports = {};

  run(): Promise<void> {
    const namespace: unknown = Reflect.get(globalThis, this.argv[1] ?? '');
    if (typeof namespace !== 'object' || namespace === null) throw new Error('no namespace');
    return behaviour(Object.fromEntries(Object.entries(namespace)));
  }
}

// The stub registers on the real namespace object, so it writes through Reflect.
function namespaceOf(name: string): object {
  const value: unknown = Reflect.get(globalThis, name);
  if (typeof value !== 'object' || value === null) throw new Error(`no namespace ${name}`);
  return value;
}

function readyThenWait(goVersion: string, name: string): Behaviour {
  return (namespace) =>
    new Promise<void>((resolve) => {
      Reflect.set(namespaceOf(name), 'shutdown', () => {
        shutdownCalls += 1;
        resolve();
      });
      Reflect.set(namespaceOf(name), 'echo', (value: unknown) => ({ ok: true, value }));
      Reflect.set(namespaceOf(name), 'fail', (message: unknown) => ({
        ok: false,
        error: { code: 'parse_error', message },
      }));
      const ready = namespace.ready;
      if (typeof ready === 'function') Reflect.apply(ready, undefined, [{ goVersion }]);
    });
}

describe('loadGoWasm lifecycle', () => {
  beforeEach(() => {
    Reflect.set(globalThis, 'Go', StubGo);
    shutdownCalls = 0;
  });

  afterEach(() => {
    Reflect.deleteProperty(globalThis, 'Go');
  });

  it('times out when Go never calls ready, and removes the namespace', async () => {
    behaviour = () => new Promise(() => undefined);
    const load = loadGoWasm({ source: EMPTY_MODULE, namespace: 'stubTimeout', readyTimeoutMs: 20 });
    await expect(load).rejects.toThrow(/did not call ready within 20 ms/);
    expect(Reflect.has(globalThis, 'stubTimeout')).toBe(false);
  });

  it('rejects a failed load even if the shutdown callback never exits', async () => {
    let finish: () => void = () => {
      throw new Error('test runtime has not started');
    };
    const exited = new Promise<void>((resolve) => {
      finish = resolve;
    });
    behaviour = () => {
      Reflect.set(namespaceOf('stubHung'), 'shutdown', () => {
        shutdownCalls += 1;
      });
      return exited;
    };
    try {
      const load = loadGoWasm({ source: EMPTY_MODULE, namespace: 'stubHung', readyTimeoutMs: 20 });
      await expect(load).rejects.toThrow(/did not call ready within 20 ms/);
      expect(shutdownCalls).toBe(1);
      expect(Reflect.has(globalThis, 'stubHung')).toBe(false);
    } finally {
      finish();
    }
  });

  it('does not replace a namespace during two simultaneous loads', async () => {
    behaviour = readyThenWait('go1.27.4', 'stubRace');
    const options = { source: EMPTY_MODULE, namespace: 'stubRace' };
    const results = await Promise.allSettled([loadGoWasm(options), loadGoWasm(options)]);
    try {
      expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
      const error: unknown = results.find((result) => result.status === 'rejected')?.reason;
      expect(error).toBeInstanceOf(GoWasmError);
    } finally {
      await Promise.all(
        results.flatMap((result) => (result.status === 'fulfilled' ? [result.value.close()] : []))
      );
    }
    expect(Reflect.has(globalThis, 'stubRace')).toBe(false);
  });

  it('reports an exit before ready as GoExitError', async () => {
    behaviour = () => Promise.resolve();
    const load = loadGoWasm({ source: EMPTY_MODULE, namespace: 'stubExit' });
    await expect(load).rejects.toBeInstanceOf(GoExitError);
  });

  it('wraps a crash before ready in GoExitError with the cause', async () => {
    const trap = new Error('unreachable');
    behaviour = () => Promise.reject(trap);
    const load = loadGoWasm({ source: EMPTY_MODULE, namespace: 'stubCrash' });
    await expect(load).rejects.toMatchObject({ name: 'GoExitError', cause: trap });
  });

  it('shuts Go down when the version does not match', async () => {
    behaviour = readyThenWait('go1.0.0', 'stubVersion');
    const load = loadGoWasm({
      source: EMPTY_MODULE,
      namespace: 'stubVersion',
      expectedGoVersion: 'go1.27.4',
    });
    await expect(load).rejects.toBeInstanceOf(GoVersionMismatchError);
    expect(shutdownCalls).toBe(1);
    expect(Reflect.has(globalThis, 'stubVersion')).toBe(false);
  });

  it('shares one shutdown between concurrent close calls', async () => {
    behaviour = readyThenWait('go1.27.4', 'stubClose');
    const module = await loadGoWasm({ source: EMPTY_MODULE, namespace: 'stubClose' });
    expect(module.call('echo', ['hi'], isString)).toBe('hi');
    await Promise.all([module.close(), module.close()]);
    expect(shutdownCalls).toBe(1);
    expect(Reflect.has(globalThis, 'stubClose')).toBe(false);
  });

  it('puts the Go message in GoCallError.detail and keeps the code out of it', async () => {
    behaviour = readyThenWait('go1.27.4', 'stubDetail');
    const module = await loadGoWasm({ source: EMPTY_MODULE, namespace: 'stubDetail' });

    expect(() => module.call('fail', ['line 1: bad'], isString)).toThrow(
      expect.objectContaining({
        code: 'parse_error',
        detail: 'line 1: bad',
        message: 'parse_error: line 1: bad',
      })
    );
    await module.close();
  });

  it('reports how long compile and start-up took', async () => {
    behaviour = (namespace) =>
      new Promise<void>((resolve) => {
        Reflect.set(namespaceOf('stubTiming'), 'shutdown', resolve);
        // Go's start-up: ready arrives 30 ms after the program starts.
        setTimeout(() => {
          const ready = namespace.ready;
          if (typeof ready === 'function') Reflect.apply(ready, undefined, [{ goVersion: 'go1' }]);
        }, 30);
      });
    const module = await loadGoWasm({ source: EMPTY_MODULE, namespace: 'stubTiming' });
    const { compileMs, readyMs, totalMs } = module.timing;

    expect(compileMs).toBeGreaterThanOrEqual(0);
    expect(readyMs).toBeGreaterThanOrEqual(25);
    expect(totalMs).toBeCloseTo(compileMs + readyMs, 6);
    await module.close();
  });

  it('checks the integrity digest before it runs the module', async () => {
    behaviour = readyThenWait('go1.27.4', 'stubIntegrity');
    const good = await integrityOf(EMPTY_MODULE);
    const bad = await integrityOf(new Uint8Array([1]));

    await expect(
      loadGoWasm({ source: EMPTY_MODULE, namespace: 'stubIntegrity', integrity: bad })
    ).rejects.toBeInstanceOf(GoIntegrityError);
    expect(Reflect.has(globalThis, 'stubIntegrity')).toBe(false);
    const response = new Response(EMPTY_MODULE, {
      headers: { 'content-type': 'application/wasm' },
    });
    const module = await loadGoWasm({
      source: response,
      namespace: 'stubIntegrity',
      integrity: good,
    });
    await module.close();
  });

  it('compiles the bytes it checked, even if the caller changes them during the check', async () => {
    behaviour = readyThenWait('go1.27.4', 'stubSnapshot');
    const bytes = EMPTY_MODULE.slice();
    const integrity = await integrityOf(bytes);

    const load = loadGoWasm({ source: bytes, namespace: 'stubSnapshot', integrity });
    bytes.fill(0);

    const module = await load;
    await module.close();
  });

  it('refuses a namespace that is already taken', async () => {
    Reflect.set(globalThis, 'stubTaken', {});
    try {
      await expect(
        loadGoWasm({ source: EMPTY_MODULE, namespace: 'stubTaken' })
      ).rejects.toBeInstanceOf(GoWasmError);
    } finally {
      Reflect.deleteProperty(globalThis, 'stubTaken');
    }
  });
});
