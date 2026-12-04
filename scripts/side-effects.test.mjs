import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const browserPackages = ['charts', 'go-wasm', 'posthog', 'tokens', 'ui', 'validate'];

for (const name of browserPackages) {
  test(`@cteic/${name} declares its side effects so a bundler can drop unused modules`, () => {
    const manifest = JSON.parse(
      readFileSync(resolve(here, '../packages', name, 'package.json'), 'utf8')
    );
    assert.ok('sideEffects' in manifest, 'package.json has no "sideEffects" field');
    assert.ok(
      manifest.sideEffects === false || Array.isArray(manifest.sideEffects),
      '"sideEffects" must be false or a list of files'
    );
  });
}
