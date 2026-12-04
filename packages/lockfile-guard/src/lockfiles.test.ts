import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { findLockfiles, fingerprintOf, fingerprintPnpmLock, lockfileNames } from './lockfiles.ts';

const nativeLock = `lockfileVersion: '9.0'

packages:

  left-pad@1.3.0:
    resolution: {integrity: sha512-XI5MPzVNApjAyhQzphX8Bkm==}
`;

const formattedLock = `lockfileVersion: "9.0"

packages:
  left-pad@1.3.0:
    resolution:
      {
        integrity: sha512-XI5MPzVNApjAyhQzphX8Bkm==,
      }
`;

let repo = '';

function write(relativePath: string, text: string): void {
  const full = join(repo, relativePath);
  mkdirSync(join(full, '..'), { recursive: true });
  writeFileSync(full, text);
}

beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), 'lockfile-guard-find-'));
});

afterEach(() => {
  rmSync(repo, { recursive: true, force: true });
});

describe('findLockfiles', () => {
  it('finds a lockfile at the root', () => {
    write('pnpm-lock.yaml', nativeLock);

    expect(findLockfiles(repo)).toEqual([{ path: 'pnpm-lock.yaml', name: 'pnpm-lock.yaml' }]);
  });

  it('finds one nested in a workspace package', () => {
    write('apps/web/pnpm-lock.yaml', nativeLock);

    expect(findLockfiles(repo)).toEqual([
      { path: 'apps/web/pnpm-lock.yaml', name: 'pnpm-lock.yaml' },
    ]);
  });

  it('skips node_modules, .git and build output', () => {
    write('node_modules/pkg/pnpm-lock.yaml', nativeLock);
    write('.git/pnpm-lock.yaml', nativeLock);
    write('dist/pnpm-lock.yaml', nativeLock);
    write('coverage/pnpm-lock.yaml', nativeLock);

    expect(findLockfiles(repo)).toEqual([]);
  });

  it('returns results sorted by path', () => {
    write('pnpm-lock.yaml', nativeLock);
    write('apps/web/yarn.lock', '');
    write('packages/ui/package-lock.json', '{}');

    expect(findLockfiles(repo).map((lockfile) => lockfile.path)).toEqual([
      'apps/web/yarn.lock',
      'packages/ui/package-lock.json',
      'pnpm-lock.yaml',
    ]);
  });

  it('finds every name it claims to cover', () => {
    for (const name of lockfileNames) {
      write(name, '');
    }

    expect(
      findLockfiles(repo)
        .map((lockfile) => lockfile.name)
        .sort()
    ).toEqual([...lockfileNames].sort());
  });

  it('ignores a file that is not a lockfile', () => {
    write('package.json', '{}');
    write('pnpm-workspace.yaml', '');

    expect(findLockfiles(repo)).toEqual([]);
  });
});

describe('fingerprintPnpmLock', () => {
  it('calls pnpm output native', () => {
    expect(fingerprintPnpmLock(nativeLock)).toBe('native');
  });

  it('calls Prettier output formatted', () => {
    expect(fingerprintPnpmLock(formattedLock)).toBe('formatted');
  });

  it('spots a double quoted lockfileVersion on its own', () => {
    expect(fingerprintPnpmLock('lockfileVersion: "9.0"\n')).toBe('formatted');
  });

  it('spots an expanded resolution block on its own', () => {
    expect(fingerprintPnpmLock('packages:\n  a@1.0.0:\n    resolution: {\n')).toBe('formatted');
  });

  it('admits it cannot tell from an empty file', () => {
    expect(fingerprintPnpmLock('')).toBe('unknown');
  });
});

describe('fingerprintOf', () => {
  it('judges pnpm-lock.yaml', () => {
    expect(fingerprintOf('pnpm-lock.yaml', formattedLock)).toBe('formatted');
  });

  it.each([['package-lock.json'], ['yarn.lock'], ['deno.lock'], ['bun.lockb']])(
    'does not guess at %s',
    (name) => {
      expect(fingerprintOf(name, formattedLock)).toBe('unknown');
    }
  );
});
