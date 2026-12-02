import { GoRuntimeMissingError } from './errors.ts';

/**
 * Loads `wasm_exec.js` with a script tag and resolves once `globalThis.Go` exists. Serve
 * the copy from the toolchain that built the module: `$(go env GOROOT)/lib/wasm/wasm_exec.js`.
 */
export async function loadWasmExecScript(url: string): Promise<void> {
  if (typeof Reflect.get(globalThis, 'Go') === 'function') return;
  await new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = url;
    script.addEventListener('load', () => {
      resolve();
    });
    script.addEventListener('error', () => {
      reject(new Error(`Could not load ${url}`));
    });
    document.head.append(script);
  });
  if (typeof Reflect.get(globalThis, 'Go') !== 'function') throw new GoRuntimeMissingError();
}
