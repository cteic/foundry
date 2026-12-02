import {
  GoCallError,
  GoExitError,
  GoRuntimeMissingError,
  GoVersionMismatchError,
  loaderErrorCode,
} from './errors.ts';
import {
  isCallFailure,
  isCallSuccess,
  isGoRuntime,
  isReadyInfo,
  isRecord,
  type GoRuntime,
  type Guard,
  type ReadyInfo,
} from './guards.ts';
import { assertImportsProvided, compileWasm, type WasmSource } from './instantiate.ts';

export interface LoadGoWasmOptions {
  /** The compiled Go program: a `fetch()` response, a promise of one, or its bytes. */
  source: WasmSource;
  /** Global name of the object the Go side registers its functions on. */
  namespace: string;
  /** `runtime.Version()` of the toolchain that built `wasm_exec.js`, for example `go1.27.4`. */
  expectedGoVersion?: string;
  /** How long to wait for the Go side to call `ready`. Default: 10 seconds. */
  readyTimeoutMs?: number;
}

export interface GoWasmModule {
  /** The Go version the module reported when it became ready. */
  readonly goVersion: string;
  /** Calls a Go function and returns its value once `guard` accepts it. */
  call: <T>(name: string, args: readonly unknown[], guard: Guard<T>) => T;
  /** Asks the Go side to shut down and waits for the program to exit. Safe to call twice. */
  close: () => Promise<void>;
}

const DEFAULT_READY_TIMEOUT_MS = 10_000;

/**
 * Loads a Go program built with `GOOS=js GOARCH=wasm` and resolves once it signals ready.
 * Load the matching `wasm_exec.js` first: `@cteic/go-wasm/node` does that in Node, and a
 * browser page loads it with a script tag.
 */
export async function loadGoWasm(options: LoadGoWasmOptions): Promise<GoWasmModule> {
  const runtime = createRuntime();
  const module = await compileWasm(options.source);
  assertImportsProvided(module, runtime.importObject);
  const instance = await WebAssembly.instantiate(module, runtime.importObject);

  const namespace: Record<string, unknown> = {};
  const ready = waitForReady(namespace, options.readyTimeoutMs ?? DEFAULT_READY_TIMEOUT_MS);
  Reflect.set(globalThis, options.namespace, namespace);
  runtime.argv = ['js', options.namespace];
  const exited = runtime.run(instance);

  let info: ReadyInfo;
  try {
    info = await Promise.race([ready.promise, exited.then(() => exitedEarly())]);
  } catch (error) {
    Reflect.deleteProperty(globalThis, options.namespace);
    throw error;
  } finally {
    ready.cancel();
  }
  checkVersion(info.goVersion, options.expectedGoVersion);
  return createModule({ namespace, globalName: options.namespace, info, exited });
}

function createRuntime(): GoRuntime {
  const constructor: unknown = Reflect.get(globalThis, 'Go');
  if (typeof constructor !== 'function') throw new GoRuntimeMissingError();
  const runtime: unknown = Reflect.construct(constructor, []);
  if (!isGoRuntime(runtime)) {
    throw new GoVersionMismatchError(
      'globalThis.Go does not look like the Go class from wasm_exec.js.'
    );
  }
  return runtime;
}

function waitForReady(namespace: Record<string, unknown>, timeoutMs: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const promise = new Promise<ReadyInfo>((resolve, reject) => {
    namespace.ready = (info: unknown) => {
      if (isReadyInfo(info)) resolve(info);
      else
        reject(new GoVersionMismatchError('The Go side called ready without a goVersion string.'));
    };
    timer = setTimeout(() => {
      reject(new GoExitError(`The Go program did not call ready within ${String(timeoutMs)} ms.`));
    }, timeoutMs);
  });
  return {
    promise,
    cancel: () => {
      clearTimeout(timer);
    },
  };
}

function exitedEarly(): never {
  throw new GoExitError('The Go program exited before it called ready. Check its stderr.');
}

function checkVersion(actual: string, expected: string | undefined) {
  if (expected !== undefined && actual !== expected) {
    throw new GoVersionMismatchError(
      `The module was built with ${actual}, but wasm_exec.js is from ${expected}. Rebuild one of them.`
    );
  }
}

interface ModuleParts {
  namespace: Record<string, unknown>;
  globalName: string;
  info: ReadyInfo;
  exited: Promise<void>;
}

function createModule({ namespace, globalName, info, exited }: ModuleParts): GoWasmModule {
  let isClosed = false;
  return {
    goVersion: info.goVersion,
    call<T>(name: string, args: readonly unknown[], guard: Guard<T>): T {
      if (isClosed) throw new GoCallError(loaderErrorCode.closed, 'The module is closed.');
      return callGo({ namespace, name, args }, guard);
    },
    async close() {
      if (isClosed) return;
      isClosed = true;
      const shutdown = namespace.shutdown;
      if (typeof shutdown === 'function') Reflect.apply(shutdown, namespace, []);
      await exited;
      Reflect.deleteProperty(globalThis, globalName);
    },
  };
}

interface Call {
  namespace: Record<string, unknown>;
  name: string;
  args: readonly unknown[];
}

function callGo<T>({ namespace, name, args }: Call, guard: Guard<T>): T {
  const target = namespace[name];
  if (typeof target !== 'function') {
    throw new GoCallError(loaderErrorCode.notFound, `The Go side registered no function ${name}.`);
  }
  const result: unknown = Reflect.apply(target, namespace, args);
  if (isCallFailure(result)) throw new GoCallError(result.error.code, result.error.message);
  if (!isCallSuccess(result)) {
    throw new GoCallError(
      loaderErrorCode.badResult,
      `${name} returned ${describe(result)}, not {ok, value}.`
    );
  }
  if (!guard(result.value)) {
    throw new GoCallError(
      loaderErrorCode.badResult,
      `${name} returned a value its guard rejected.`
    );
  }
  return result.value;
}

function describe(value: unknown): string {
  if (isRecord(value)) return `an object with keys ${Object.keys(value).join(', ')}`;
  return typeof value;
}
