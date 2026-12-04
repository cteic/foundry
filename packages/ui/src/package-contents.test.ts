import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { expect, it } from 'vitest';

// Reads the built dist, so it runs after `pnpm build`, as every root command does.
const packageDir = fileURLToPath(new URL('..', import.meta.url));
const run = promisify(execFile);

async function listPackedFiles(): Promise<string[]> {
  const { stdout } = await run('pnpm', ['pack', '--dry-run', '--json'], { cwd: packageDir });
  const parsed: unknown = JSON.parse(stdout);
  if (typeof parsed !== 'object' || parsed === null || !('files' in parsed)) return [];
  const { files } = parsed;
  if (!Array.isArray(files)) return [];
  return files.flatMap((file: unknown) =>
    typeof file === 'object' && file !== null && 'path' in file && typeof file.path === 'string'
      ? [file.path]
      : []
  );
}

async function readMapSources(mapPath: string): Promise<string[]> {
  const parsed: unknown = JSON.parse(await readFile(join(packageDir, mapPath), 'utf8'));
  if (typeof parsed !== 'object' || parsed === null || !('sources' in parsed)) return [];
  const { sources } = parsed;
  if (!Array.isArray(sources)) return [];
  return sources
    .filter((source: unknown) => typeof source === 'string')
    .map((source: string) => normalize(join(dirname(mapPath), source)));
}

it('packs the source file behind every source map it ships', async () => {
  const packed = await listPackedFiles();
  const maps = packed.filter((path) => path.endsWith('.map'));
  const sources = (await Promise.all(maps.map(readMapSources))).flat();

  expect(maps.length).toBeGreaterThan(0);
  expect(sources.filter((source) => !packed.includes(source))).toEqual([]);
}, 30_000);

it('leaves tests and test setup out of the package', async () => {
  const packed = await listPackedFiles();

  expect(packed.filter((path) => /\.test\.tsx?$|test-setup/.test(path))).toEqual([]);
}, 30_000);
