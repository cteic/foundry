import { readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

/** Lockfile names a formatter must never rewrite, in the order reports list them. */
export const lockfileNames = [
  'pnpm-lock.yaml',
  'package-lock.json',
  'npm-shrinkwrap.json',
  'yarn.lock',
  'bun.lock',
  'bun.lockb',
  'deno.lock',
] as const;

const lockfileSet = new Set<string>(lockfileNames);

const skippedDirs = new Set([
  'node_modules',
  '.git',
  'dist',
  'build',
  'coverage',
  '.next',
  '.turbo',
  '.svelte-kit',
]);

export interface Lockfile {
  /** Path relative to the repo root, with forward slashes. */
  path: string;
  name: string;
}

/**
 * Whether the package manager wrote a lockfile, or a formatter has been through it.
 * `unknown` means this lockfile format has no fingerprint worth trusting.
 */
export type Fingerprint = 'native' | 'formatted' | 'unknown';

function toPosix(path: string): string {
  return sep === '/' ? path : path.split(sep).join('/');
}

/** Every lockfile in the tree, skipping generated and vendored directories. */
export function findLockfiles(root: string): Lockfile[] {
  const found: Lockfile[] = [];
  const queue: string[] = [root];
  while (queue.length > 0) {
    const dir = queue.pop();
    if (dir === undefined) {
      break;
    }
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory() && !skippedDirs.has(entry.name)) {
        queue.push(full);
        continue;
      }
      if (entry.isFile() && lockfileSet.has(entry.name)) {
        found.push({ path: toPosix(relative(root, full)), name: entry.name });
      }
    }
  }
  return found.sort((left, right) => left.path.localeCompare(right.path));
}

/**
 * pnpm writes `resolution: {integrity: sha512-...}` inline and quotes scalars with
 * single quotes. Prettier expands the block over several lines and uses double
 * quotes, so either shape tells you which tool wrote the file last.
 */
export function fingerprintPnpmLock(text: string): Fingerprint {
  const hasExpandedResolution = /^\s*resolution:\s*\{\s*$/m.test(text);
  const hasDoubleQuotedVersion = /^lockfileVersion:\s*"/m.test(text);
  if (hasExpandedResolution || hasDoubleQuotedVersion) {
    return 'formatted';
  }
  const hasInlineResolution = /^\s*resolution:\s*\{integrity:/m.test(text);
  const hasSingleQuotedVersion = /^lockfileVersion:\s*'/m.test(text);
  return hasInlineResolution || hasSingleQuotedVersion ? 'native' : 'unknown';
}

/**
 * Only `pnpm-lock.yaml` has a fingerprint worth acting on. npm and Deno write JSON
 * that Prettier barely changes, and Prettier has no parser for `yarn.lock`, so a
 * guess there would be noise.
 */
export function fingerprintOf(name: string, text: string): Fingerprint {
  return name === 'pnpm-lock.yaml' ? fingerprintPnpmLock(text) : 'unknown';
}
