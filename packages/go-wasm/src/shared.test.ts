import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { GoWasmError } from './errors.ts';
import { loadGoWasm, type GoWasmModule, type LoadGoWasmOptions } from './loader.ts';
import { createSharedGoWasm, createSharedResource } from './shared.ts';

interface Counted {
  id: number;
}

interface Harness {
  opens: () => number;
  closed: Counted[];
  open: () => Promise<Counted>;
  close: (value: Counted) => Promise<void>;
}

function harness(failures = 0): Harness {
  let opens = 0;
  const closed: Counted[] = [];
  return {
    opens: () => opens,
    closed,
    open() {
      opens += 1;
      if (opens <= failures) return Promise.reject(new Error(`open ${String(opens)} failed`));
      return Promise.resolve({ id: opens });
    },
    close(value) {
      closed.push(value);
      return Promise.resolve();
    },
  };
}

describe('createSharedResource', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('reuses the value across an unmount and an immediate remount', async () => {
    const h = harness();
    const shared = createSharedResource({ open: h.open, close: h.close });

    const first = await shared.acquire();
    shared.release();
    const second = await shared.acquire();
    await vi.runAllTimersAsync();

    expect(second).toBe(first);
    expect(h.opens()).toBe(1);
    expect(h.closed).toEqual([]);
    expect(shared.holders()).toBe(1);
  });

  it('closes once after the last holder releases', async () => {
    const h = harness();
    const shared = createSharedResource({ open: h.open, close: h.close });

    const [a, b] = await Promise.all([shared.acquire(), shared.acquire()]);
    shared.release();
    await vi.runAllTimersAsync();
    expect(h.closed).toEqual([]);
    shared.release();
    shared.release();
    await vi.runAllTimersAsync();

    expect(a).toBe(b);
    expect(h.closed).toEqual([{ id: 1 }]);
    expect(shared.holders()).toBe(0);
  });

  it('opens a fresh value after a close, once the old one has closed', async () => {
    const h = harness();
    const shared = createSharedResource({ open: h.open, close: h.close });

    await shared.acquire();
    shared.release();
    await vi.runAllTimersAsync();
    const reopened = await shared.acquire();

    expect(reopened).toEqual({ id: 2 });
    expect(h.closed).toEqual([{ id: 1 }]);
  });

  it('forgets a failed open, so the next acquire retries', async () => {
    const h = harness(1);
    const shared = createSharedResource({ open: h.open, close: h.close });

    await expect(shared.acquire()).rejects.toThrow('open 1 failed');
    shared.release();
    const retried = await shared.acquire();
    shared.release();
    await vi.runAllTimersAsync();

    expect(retried).toEqual({ id: 2 });
    expect(h.opens()).toBe(2);
    expect(h.closed).toEqual([{ id: 2 }]);
  });

  it('waits closeDelayMs before closing, and an acquire inside it cancels the close', async () => {
    const h = harness();
    const shared = createSharedResource({ open: h.open, close: h.close, closeDelayMs: 100 });

    await shared.acquire();
    shared.release();
    await vi.advanceTimersByTimeAsync(99);
    await shared.acquire();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(h.closed).toEqual([]);
    shared.release();
    await vi.advanceTimersByTimeAsync(100);

    expect(h.closed).toEqual([{ id: 1 }]);
    expect(h.opens()).toBe(1);
  });
});

// The smallest valid module, and a stub of the Go class from wasm_exec.js that
// calls ready and waits for shutdown, as a real Go program does.
const EMPTY_MODULE = Uint8Array.from([0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00]);
let runs = 0;
let shutdowns = 0;

class StubGo {
  argv: string[] = [];
  importObject: WebAssembly.Imports = {};

  run(): Promise<void> {
    runs += 1;
    const namespace: unknown = Reflect.get(globalThis, this.argv[1] ?? '');
    if (typeof namespace !== 'object' || namespace === null) throw new Error('no namespace');
    return new Promise((resolve) => {
      Reflect.set(namespace, 'shutdown', () => {
        shutdowns += 1;
        resolve();
      });
      const ready: unknown = Reflect.get(namespace, 'ready');
      if (typeof ready === 'function') Reflect.apply(ready, undefined, [{ goVersion: 'go1.27.4' }]);
    });
  }
}

describe('createSharedGoWasm', () => {
  beforeEach(() => {
    Reflect.set(globalThis, 'Go', StubGo);
    runs = 0;
    shutdowns = 0;
  });

  afterEach(() => {
    Reflect.deleteProperty(globalThis, 'Go');
  });

  it('survives a double mount without a namespace collision or a second load', async () => {
    const shared = createSharedGoWasm();
    const options = { source: EMPTY_MODULE, namespace: 'sharedDoubleMount' };

    // Mount, unmount, mount again, as a development double mount does.
    const first = shared.acquire(options);
    shared.release('sharedDoubleMount');
    const second = shared.acquire(options);

    expect(await second).toBe(await first);
    expect(runs).toBe(1);
    shared.release('sharedDoubleMount');
    await vi.waitFor(() => {
      expect(Reflect.has(globalThis, 'sharedDoubleMount')).toBe(false);
    });
    expect(shutdowns).toBe(1);
  });

  it('shows the collision the shared loader avoids', async () => {
    const options = { source: EMPTY_MODULE, namespace: 'sharedCollision' };
    const module = await loadGoWasm(options);

    await expect(loadGoWasm(options)).rejects.toBeInstanceOf(GoWasmError);
    await module.close();
  });

  it('keeps one module per namespace and ignores an unknown release', async () => {
    const loads: string[] = [];
    function load(options: LoadGoWasmOptions): Promise<GoWasmModule> {
      loads.push(options.namespace);
      return Promise.resolve({
        goVersion: 'go1.27.4',
        timing: { compileMs: 0, readyMs: 0, totalMs: 0 },
        call: () => {
          throw new Error('not used');
        },
        close: () => Promise.resolve(),
      });
    }
    const shared = createSharedGoWasm({ load });

    const first = await shared.acquire({ source: EMPTY_MODULE, namespace: 'a' });
    const second = await shared.acquire({ source: EMPTY_MODULE, namespace: 'a' });
    const other = await shared.acquire({ source: EMPTY_MODULE, namespace: 'b' });
    shared.release('unknown');

    expect(second).toBe(first);
    expect(other).not.toBe(first);
    expect(loads).toEqual(['a', 'b']);
    expect(shared.holders('a')).toBe(2);
    expect(shared.holders('unknown')).toBe(0);
  });

  it('loads again from the source of the latest acquire', async () => {
    const sources: LoadGoWasmOptions['source'][] = [];
    let closes = 0;
    function load(options: LoadGoWasmOptions): Promise<GoWasmModule> {
      sources.push(options.source);
      if (sources.length === 1) return Promise.reject(new Error('network down'));
      return Promise.resolve({
        goVersion: 'go1.27.4',
        timing: { compileMs: 0, readyMs: 0, totalMs: 0 },
        call: () => {
          throw new Error('not used');
        },
        close() {
          closes += 1;
          return Promise.resolve();
        },
      });
    }
    const shared = createSharedGoWasm({ load });
    const failed = new Uint8Array([1]);
    const opened = new Uint8Array([2]);
    const reopened = new Uint8Array([3]);

    await expect(shared.acquire({ source: failed, namespace: 'fresh' })).rejects.toThrow();
    const retried = await shared.acquire({ source: opened, namespace: 'fresh' });
    const ignored = await shared.acquire({ source: new Uint8Array([9]), namespace: 'fresh' });
    expect(ignored).toBe(retried);
    shared.release('fresh');
    shared.release('fresh');
    shared.release('fresh');
    await vi.waitFor(() => {
      expect(closes).toBe(1);
    });
    const again = await shared.acquire({ source: reopened, namespace: 'fresh' });

    expect(again).not.toBe(retried);
    expect(sources).toEqual([failed, opened, reopened]);
  });

  it('lets a failed load be retried under the same namespace', async () => {
    let attempts = 0;
    function load(options: LoadGoWasmOptions): Promise<GoWasmModule> {
      attempts += 1;
      if (attempts === 1) return Promise.reject(new Error('network down'));
      return loadGoWasm(options);
    }
    const shared = createSharedGoWasm({ load });
    const options = { source: EMPTY_MODULE, namespace: 'sharedRetry' };

    await expect(shared.acquire(options)).rejects.toThrow('network down');
    shared.release('sharedRetry');
    const module = await shared.acquire(options);

    expect(module.goVersion).toBe('go1.27.4');
    expect(attempts).toBe(2);
    await module.close();
  });
});
