// Every source map in the packed tarball must point at a file that is also packed,
// or a debugger shows "source not found". Needs the build: `pnpm test` builds first.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { describe, expect, it } from 'vitest';

import { isRecord } from './json.ts';

const packageDir = join(import.meta.dirname, '..');

function packedFiles(): Set<string> {
  const output: unknown = JSON.parse(
    execFileSync('pnpm', ['pack', '--dry-run', '--json'], { cwd: packageDir, encoding: 'utf8' })
  );
  if (!isRecord(output) || !Array.isArray(output.files)) throw new Error('unexpected pack output');
  return new Set(
    output.files.flatMap((file: unknown) =>
      isRecord(file) && isString(file.path) ? [file.path] : []
    )
  );
}

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

function isSources(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(isString);
}

describe.runIf(existsSync(join(packageDir, 'dist')))('the packed tarball', () => {
  it('packs the source every source map points at, and no tests', () => {
    const files = packedFiles();
    const maps = [...files].filter((file) => file.endsWith('.map'));
    const missing: string[] = [];

    for (const map of maps) {
      const parsed: unknown = JSON.parse(readFileSync(join(packageDir, map), 'utf8'));
      const sources = isRecord(parsed) && isSources(parsed.sources) ? parsed.sources : [];
      for (const source of sources) {
        const target = normalize(join(dirname(map), source));
        if (!files.has(target)) missing.push(`${map} -> ${target}`);
      }
    }

    expect(maps.length).toBeGreaterThan(0);
    expect(missing).toEqual([]);
    expect([...files].filter((file) => file.endsWith('.test.ts'))).toEqual([]);
  });
});
