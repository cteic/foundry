import { describe, expect, it } from 'vitest';

import {
  coversLockfile,
  defaultIgnoreFile,
  effectiveIgnoreFiles,
  ignorePatterns,
  parsePrettierCommand,
  patternCovers,
} from './ignore-coverage.ts';

const sharedIgnore = 'node_modules/@cteic/prettier-config/prettierignore';

describe('parsePrettierCommand', () => {
  it('sees Prettier behind a build step', () => {
    const parsed = parsePrettierCommand('pnpm run build && prettier --write .');

    expect(parsed.usesPrettier).toBe(true);
    expect(parsed.ignorePaths).toEqual([]);
  });

  it('collects both ignore paths in order', () => {
    const parsed = parsePrettierCommand(
      `prettier --check . --ignore-path ${sharedIgnore} --ignore-path .prettierignore`
    );

    expect(parsed.ignorePaths).toEqual([sharedIgnore, '.prettierignore']);
  });

  it('reads the --ignore-path=value form', () => {
    const parsed = parsePrettierCommand(`prettier --check . --ignore-path=${sharedIgnore}`);

    expect(parsed.ignorePaths).toEqual([sharedIgnore]);
  });

  it('does not take a following flag as the path', () => {
    const parsed = parsePrettierCommand('prettier --check . --ignore-path --write');

    expect(parsed.ignorePaths).toEqual([]);
  });

  it('recognises a path to the binary', () => {
    expect(parsePrettierCommand('./node_modules/.bin/prettier --write .').usesPrettier).toBe(true);
  });

  it('reports another formatter as not Prettier', () => {
    expect(parsePrettierCommand('biome format --write .').usesPrettier).toBe(false);
  });
});

describe('effectiveIgnoreFiles', () => {
  it('falls back to .prettierignore when no flag is passed', () => {
    expect(effectiveIgnoreFiles({ usesPrettier: true, ignorePaths: [] })).toEqual([
      defaultIgnoreFile,
    ]);
  });

  it('uses only the named files once a flag is passed', () => {
    expect(effectiveIgnoreFiles({ usesPrettier: true, ignorePaths: [sharedIgnore] })).toEqual([
      sharedIgnore,
    ]);
  });
});

describe('ignorePatterns', () => {
  it('drops blank lines and comments', () => {
    const text = '# a comment\n\npnpm-lock.yaml\n  yarn.lock  \n\n# another\n';

    expect(ignorePatterns(text)).toEqual(['pnpm-lock.yaml', 'yarn.lock']);
  });
});

describe('patternCovers', () => {
  it.each([
    ['pnpm-lock.yaml', 'pnpm-lock.yaml'],
    ['**/pnpm-lock.yaml', 'pnpm-lock.yaml'],
    ['/pnpm-lock.yaml', 'pnpm-lock.yaml'],
    ['*.lock', 'yarn.lock'],
    ['*.lock', 'Cargo.lock'],
  ])('pattern %s covers %s', (pattern, name) => {
    expect(patternCovers(pattern, name)).toBe(true);
  });

  it.each([
    ['*.lock', 'pnpm-lock.yaml'],
    ['package-lock.json', 'pnpm-lock.yaml'],
    ['dist/', 'pnpm-lock.yaml'],
    ['!pnpm-lock.yaml', 'pnpm-lock.yaml'],
  ])('pattern %s does not cover %s', (pattern, name) => {
    expect(patternCovers(pattern, name)).toBe(false);
  });
});

describe('coversLockfile', () => {
  it('passes when any pattern matches', () => {
    expect(coversLockfile(['dist/', 'pnpm-lock.yaml'], 'pnpm-lock.yaml')).toBe(true);
  });

  it('fails on an empty set', () => {
    expect(coversLockfile([], 'pnpm-lock.yaml')).toBe(false);
  });
});
