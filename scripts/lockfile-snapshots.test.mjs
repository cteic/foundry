import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { URL } from 'node:url';
import { parse } from 'yaml';

test('workspace test runner references resolve to the exact peer snapshot', () => {
  const lock = parse(readFileSync(new URL('../pnpm-lock.yaml', import.meta.url), 'utf8'));
  const missing = [];
  for (const [path, importer] of Object.entries(lock.importers)) {
    const version = importer.devDependencies?.vitest?.version;
    if (version && !version.startsWith('link:') && !lock.snapshots[`vitest@${version}`]) {
      missing.push(path);
    }
  }
  assert.deepEqual(missing, []);
});
