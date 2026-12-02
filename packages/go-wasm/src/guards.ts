/** A type guard: the only way a value from WebAssembly gets a type. */
export type Guard<T> = (value: unknown) => value is T;

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isString(value: unknown): value is string {
  return typeof value === 'string';
}

export function isBoolean(value: unknown): value is boolean {
  return typeof value === 'boolean';
}

/** A function value whose arguments and result are still unchecked. */
export type Callable = (...args: unknown[]) => unknown;

export function isCallable(value: unknown): value is Callable {
  return typeof value === 'function';
}

/** Builds a guard for an array whose every item passes `item`. */
export function isArrayOf<T>(item: Guard<T>): Guard<T[]> {
  return (value: unknown): value is T[] => Array.isArray(value) && value.every(item);
}

/** The ready payload the Go side passes to `ready(info)`. */
export interface ReadyInfo {
  goVersion: string;
}

export function isReadyInfo(value: unknown): value is ReadyInfo {
  return isRecord(value) && isString(value.goVersion);
}

/** The error half of a call result: `{ ok: false, error: { code, message } }`. */
export interface CallFailure {
  ok: false;
  error: { code: string; message: string };
}

export function isCallFailure(value: unknown): value is CallFailure {
  return (
    isRecord(value) &&
    value.ok === false &&
    isRecord(value.error) &&
    isString(value.error.code) &&
    isString(value.error.message)
  );
}

/** The success half of a call result: `{ ok: true, value }`, with `value` still unchecked. */
export interface CallSuccess {
  ok: true;
  value: unknown;
}

export function isCallSuccess(value: unknown): value is CallSuccess {
  return isRecord(value) && value.ok === true && 'value' in value;
}

/** The parts of the `Go` class from `wasm_exec.js` this package uses. */
export interface GoRuntime {
  argv: string[];
  importObject: WebAssembly.Imports;
  run: (instance: WebAssembly.Instance) => Promise<void>;
}

export function isGoRuntime(value: unknown): value is GoRuntime {
  return (
    isRecord(value) &&
    Array.isArray(value.argv) &&
    isRecord(value.importObject) &&
    typeof value.run === 'function'
  );
}
