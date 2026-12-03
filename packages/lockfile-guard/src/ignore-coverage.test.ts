import { describe, expect, it } from 'vitest';

import {
  coversLockfile,
  defaultIgnoreFiles,
  effectiveIgnoreFiles,
  ignorePatterns,
  pathFromIgnoreFile,
  patternCovers,
  prettierInvocations,
  splitCommands,
} from './ignore-coverage.ts';

const sharedIgnore = 'node_modules/@cteic/prettier-config/prettierignore';

describe('splitCommands', () => {
  it('removes shell quotes and keeps a quoted path with spaces as one word', () => {
    expect(splitCommands(`prettier --ignore-path ".prettier ignore" --ignore-path 'b'`)).toEqual([
      ['prettier', '--ignore-path', '.prettier ignore', '--ignore-path', 'b'],
    ]);
  });

  it('ends a command at each shell operator', () => {
    expect(splitCommands('a 1 && b 2 || c; d | e & f')).toEqual([
      ['a', '1'],
      ['b', '2'],
      ['c'],
      ['d'],
      ['e'],
      ['f'],
    ]);
  });

  it('does not split on an operator inside quotes', () => {
    expect(splitCommands(`echo "a && b"`)).toEqual([['echo', 'a && b']]);
  });
});

describe('prettierInvocations', () => {
  it('sees Prettier behind a build step', () => {
    expect(prettierInvocations('pnpm run build && prettier --write .')).toEqual([
      { ignorePaths: [] },
    ]);
  });

  it('collects both ignore paths in order', () => {
    const [invocation] = prettierInvocations(
      `prettier --check . --ignore-path ${sharedIgnore} --ignore-path .prettierignore`
    );

    expect(invocation?.ignorePaths).toEqual([sharedIgnore, '.prettierignore']);
  });

  it('reads the --ignore-path=value form', () => {
    const [invocation] = prettierInvocations(`prettier --check . --ignore-path=${sharedIgnore}`);

    expect(invocation?.ignorePaths).toEqual([sharedIgnore]);
  });

  it('reads a quoted ignore path without its quotes', () => {
    const [invocation] = prettierInvocations('prettier --check . --ignore-path ".prettierignore"');

    expect(invocation?.ignorePaths).toEqual(['.prettierignore']);
  });

  it('keeps each invocation’s ignore paths to itself', () => {
    expect(
      prettierInvocations(
        'prettier --check . --ignore-path safe && prettier --write . --ignore-path empty'
      )
    ).toEqual([{ ignorePaths: ['safe'] }, { ignorePaths: ['empty'] }]);
  });

  it('does not take a following flag as the path', () => {
    const [invocation] = prettierInvocations('prettier --check . --ignore-path --write');

    expect(invocation?.ignorePaths).toEqual([]);
  });

  it('recognises a path to the binary', () => {
    expect(prettierInvocations('./node_modules/.bin/prettier --write .')).toHaveLength(1);
  });

  it('finds no invocation in another formatter', () => {
    expect(prettierInvocations('biome format --write .')).toEqual([]);
  });
});

describe('effectiveIgnoreFiles', () => {
  it('falls back to .gitignore and .prettierignore when no flag is passed', () => {
    expect(effectiveIgnoreFiles({ ignorePaths: [] })).toEqual([...defaultIgnoreFiles]);
    expect(defaultIgnoreFiles).toEqual(['.gitignore', '.prettierignore']);
  });

  it('uses only the named files once a flag is passed', () => {
    expect(effectiveIgnoreFiles({ ignorePaths: [sharedIgnore] })).toEqual([sharedIgnore]);
  });
});

describe('ignorePatterns', () => {
  it('drops blank lines and comments', () => {
    const text = '# a comment\n\npnpm-lock.yaml\n  yarn.lock  \n\n# another\n';

    expect(ignorePatterns(text)).toEqual(['pnpm-lock.yaml', 'yarn.lock']);
  });
});

describe('pathFromIgnoreFile', () => {
  it('reads a root ignore file against the repo root', () => {
    expect(pathFromIgnoreFile('.prettierignore', 'apps/web/pnpm-lock.yaml')).toBe(
      'apps/web/pnpm-lock.yaml'
    );
  });

  it('reads a nested ignore file against its own directory', () => {
    expect(pathFromIgnoreFile(sharedIgnore, 'pnpm-lock.yaml')).toBe('../../../pnpm-lock.yaml');
  });
});

describe('patternCovers', () => {
  it.each([
    ['pnpm-lock.yaml', 'pnpm-lock.yaml'],
    ['pnpm-lock.yaml', 'apps/web/pnpm-lock.yaml'],
    ['pnpm-lock.yaml', '../../../pnpm-lock.yaml'],
    ['**/pnpm-lock.yaml', 'apps/web/pnpm-lock.yaml'],
    ['/pnpm-lock.yaml', 'pnpm-lock.yaml'],
    ['apps/web/pnpm-lock.yaml', 'apps/web/pnpm-lock.yaml'],
    ['apps/', 'apps/web/pnpm-lock.yaml'],
    ['*.lock', 'yarn.lock'],
    ['*.lock', 'Cargo.lock'],
  ])('pattern %s covers %s', (pattern, path) => {
    expect(patternCovers(pattern, path)).toBe(true);
  });

  it.each([
    ['*.lock', 'pnpm-lock.yaml'],
    ['package-lock.json', 'pnpm-lock.yaml'],
    ['dist/', 'pnpm-lock.yaml'],
    ['pnpm-lock.yaml/', 'pnpm-lock.yaml'],
    ['!pnpm-lock.yaml', 'pnpm-lock.yaml'],
    ['/pnpm-lock.yaml', 'apps/web/pnpm-lock.yaml'],
    ['/pnpm-lock.yaml', '../../../pnpm-lock.yaml'],
    ['apps/web/pnpm-lock.yaml', 'pnpm-lock.yaml'],
  ])('pattern %s does not cover %s', (pattern, path) => {
    expect(patternCovers(pattern, path)).toBe(false);
  });
});

describe('coversLockfile', () => {
  it('passes when any pattern matches', () => {
    expect(coversLockfile(['dist/', 'pnpm-lock.yaml'], 'pnpm-lock.yaml')).toBe(true);
  });

  it('fails on an empty set', () => {
    expect(coversLockfile([], 'pnpm-lock.yaml')).toBe(false);
  });

  it('lets a later negation re-include the lockfile', () => {
    expect(coversLockfile(['pnpm-lock.yaml', '!pnpm-lock.yaml'], 'pnpm-lock.yaml')).toBe(false);
  });

  it('lets a later match override an earlier negation', () => {
    expect(coversLockfile(['!pnpm-lock.yaml', 'pnpm-lock.yaml'], 'pnpm-lock.yaml')).toBe(true);
  });

  it('cannot re-include a lockfile whose directory is ignored', () => {
    expect(coversLockfile(['apps/', '!apps/web/pnpm-lock.yaml'], 'apps/web/pnpm-lock.yaml')).toBe(
      true
    );
  });
});
