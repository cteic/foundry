import { describe, expect, it } from 'vitest';

import { runChecks, type CheckInput } from './checks.ts';

const sharedIgnore = 'node_modules/@cteic/prettier-config/prettierignore';
const guarded = `prettier --check . --ignore-path ${sharedIgnore} --ignore-path .prettierignore`;

const nativeLock =
  "lockfileVersion: '9.0'\n\npackages:\n\n  a@1.0.0:\n    resolution: {integrity: sha512-x==}\n";
const formattedLock =
  'lockfileVersion: "9.0"\n\npackages:\n  a@1.0.0:\n    resolution:\n      { integrity: sha512-x== }\n';

function check(overrides: Partial<CheckInput>): ReturnType<typeof runChecks> {
  return runChecks({
    scripts: [{ name: 'format:check', command: guarded }],
    lockfiles: [{ path: 'pnpm-lock.yaml', name: 'pnpm-lock.yaml', text: nativeLock }],
    readIgnore: (path) =>
      path === sharedIgnore ? 'pnpm-lock.yaml\nyarn.lock\n*.lock\n' : 'dist/\ncoverage/\n',
    ...overrides,
  });
}

describe('the protected check', () => {
  it('passes a repo that passes both ignore paths', () => {
    const { findings } = check({});

    expect(findings).toEqual([]);
  });

  it('fails a repo with no ignore flags and no .prettierignore', () => {
    const { findings } = check({
      scripts: [{ name: 'format', command: 'prettier --write .' }],
      readIgnore: () => undefined,
    });

    expect(findings).toHaveLength(1);
    expect(findings[0]?.check).toBe('protected');
    expect(findings[0]?.path).toBe('pnpm-lock.yaml');
  });

  it('passes a repo that relies on an implicit .prettierignore', () => {
    const { findings } = check({
      scripts: [{ name: 'format', command: 'prettier --write .' }],
      readIgnore: (path) => (path === '.prettierignore' ? 'pnpm-lock.yaml\n' : undefined),
    });

    expect(findings).toEqual([]);
  });

  it('warns that naming one ignore path drops the implicit .prettierignore', () => {
    // An --ignore-path that is not .prettierignore stops Prettier reading it at all.
    const { findings } = check({
      scripts: [{ name: 'format', command: 'prettier --write . --ignore-path other-ignore' }],
      readIgnore: (path) => (path === 'other-ignore' ? 'dist/\n' : 'pnpm-lock.yaml\n'),
    });

    expect(findings).toHaveLength(1);
    expect(findings[0]?.message).toContain('other-ignore');
    expect(findings[0]?.fix).toContain('no longer read on its own');
  });

  it('fails a script that names only .prettierignore without the lockfiles', () => {
    const { findings } = check({
      scripts: [{ name: 'format', command: 'prettier --write . --ignore-path .prettierignore' }],
      readIgnore: (path) => (path === '.prettierignore' ? 'dist/\n' : undefined),
    });

    expect(findings).toHaveLength(1);
    expect(findings[0]?.check).toBe('protected');
    expect(findings[0]?.fix).not.toContain('no longer read on its own');
  });

  it('reports a nested lockfile the root ignore list misses', () => {
    const { findings } = check({
      lockfiles: [
        { path: 'pnpm-lock.yaml', name: 'pnpm-lock.yaml', text: nativeLock },
        { path: 'apps/web/package-lock.json', name: 'package-lock.json', text: '{}' },
      ],
    });

    expect(findings.map((finding) => finding.path)).toEqual(['apps/web/package-lock.json']);
  });

  it('reports a nested lockfile that a root-anchored pattern does not reach', () => {
    const { findings } = check({
      scripts: [{ name: 'format', command: 'prettier --write .' }],
      readIgnore: (path) => (path === '.prettierignore' ? '/pnpm-lock.yaml\n' : undefined),
      lockfiles: [
        { path: 'pnpm-lock.yaml', name: 'pnpm-lock.yaml', text: nativeLock },
        { path: 'apps/web/pnpm-lock.yaml', name: 'pnpm-lock.yaml', text: nativeLock },
      ],
    });

    expect(findings.map((finding) => finding.path)).toEqual(['apps/web/pnpm-lock.yaml']);
  });

  it('fails when a later line in the same file re-includes the lockfile', () => {
    const { findings } = check({
      scripts: [{ name: 'format', command: 'prettier --write . --ignore-path .prettierignore' }],
      readIgnore: (path) =>
        path === '.prettierignore' ? 'pnpm-lock.yaml\n!pnpm-lock.yaml\n' : undefined,
    });

    expect(findings.map((finding) => finding.check)).toEqual(['protected']);
  });

  it('does not let one file re-include what another file ignores', () => {
    const { findings } = check({
      readIgnore: (path) => (path === sharedIgnore ? 'pnpm-lock.yaml\n' : '!pnpm-lock.yaml\n'),
    });

    expect(findings).toEqual([]);
  });

  it('counts .gitignore when no ignore path is passed', () => {
    const { findings } = check({
      scripts: [{ name: 'format', command: 'prettier --write .' }],
      readIgnore: (path) => (path === '.gitignore' ? 'pnpm-lock.yaml\n' : undefined),
    });

    expect(findings).toEqual([]);
  });

  it('checks every Prettier invocation in a script on its own', () => {
    const { findings } = check({
      scripts: [
        {
          name: 'format',
          command:
            'prettier --check . --ignore-path safe && prettier --write . --ignore-path empty',
        },
      ],
      readIgnore: (path) => (path === 'safe' ? 'pnpm-lock.yaml\n' : ''),
    });

    expect(findings).toHaveLength(1);
    expect(findings[0]?.message).toContain('Ignore files read: empty');
  });

  it('reads a quoted ignore path as the shell passes it', () => {
    const { findings } = check({
      scripts: [{ name: 'format', command: 'prettier --write . --ignore-path ".prettierignore"' }],
      readIgnore: (path) => (path === '.prettierignore' ? 'pnpm-lock.yaml\n' : undefined),
    });

    expect(findings).toEqual([]);
  });

  it('reports one finding per failing script', () => {
    const { findings } = check({
      scripts: [
        { name: 'format', command: 'prettier --write .' },
        { name: 'format:check', command: 'prettier --check .' },
      ],
      readIgnore: () => undefined,
    });

    expect(findings).toHaveLength(2);
  });

  it('skips a formatter that is not Prettier, with a note', () => {
    const { findings, notes } = check({
      scripts: [{ name: 'format', command: 'biome format --write .' }],
    });

    expect(findings).toEqual([]);
    expect(notes.join(' ')).toContain('does not run Prettier');
  });

  it('notes an ignore file that does not exist', () => {
    const { notes } = check({
      readIgnore: (path) => (path === sharedIgnore ? 'pnpm-lock.yaml\n' : undefined),
    });

    expect(notes.join(' ')).toContain('.prettierignore, which does not exist');
  });
});

describe('the native check', () => {
  it('fails a lockfile a formatter has already rewritten', () => {
    const { findings } = check({
      lockfiles: [{ path: 'pnpm-lock.yaml', name: 'pnpm-lock.yaml', text: formattedLock }],
    });

    expect(findings).toHaveLength(1);
    expect(findings[0]?.check).toBe('native');
    expect(findings[0]?.fix).toContain('pnpm install --lockfile-only');
  });

  it('fails a mangled lockfile even while the ignore list protects it', () => {
    // This is the case a plain `format:check` misses: Prettier is happy with its
    // own output, so only the fingerprint gives it away.
    const { findings } = check({
      lockfiles: [{ path: 'pnpm-lock.yaml', name: 'pnpm-lock.yaml', text: formattedLock }],
    });

    expect(findings.map((finding) => finding.check)).toEqual(['native']);
  });

  it('reports both checks when a lockfile is unprotected and mangled', () => {
    const { findings } = check({
      scripts: [{ name: 'format', command: 'prettier --write .' }],
      readIgnore: () => undefined,
      lockfiles: [{ path: 'pnpm-lock.yaml', name: 'pnpm-lock.yaml', text: formattedLock }],
    });

    expect(findings.map((finding) => finding.check)).toEqual(['protected', 'native']);
  });
});

describe('runChecks with nothing to check', () => {
  it('says so when the repo has no lockfile', () => {
    const { findings, notes } = check({ lockfiles: [] });

    expect(findings).toEqual([]);
    expect(notes).toEqual(['No lockfile found.']);
  });

  it('still checks the lockfile format when no script runs Prettier', () => {
    const { findings, notes } = check({
      scripts: [],
      lockfiles: [{ path: 'pnpm-lock.yaml', name: 'pnpm-lock.yaml', text: formattedLock }],
    });

    expect(findings.map((finding) => finding.check)).toEqual(['native']);
    expect(notes.join(' ')).toContain('No format script runs Prettier');
  });
});
