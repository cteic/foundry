import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { exitCode, run } from './run.ts';

interface Result {
  code: number;
  stdout: string;
  stderr: string;
}

const workspace = `minimumReleaseAge: 4320
minimumReleaseAgeExclude:
  - '@cteic/*'
minimumReleaseAgeStrict: true
strictDepBuilds: true
blockExoticSubdeps: true
trustPolicy: no-downgrade
`;

const renovate = JSON.stringify({ extends: ['github>cteic/foundry'] });

let repo = '';

function invoke(...argv: string[]): Result {
  let stdout = '';
  let stderr = '';
  const code = run(argv, {
    cwd: repo,
    stdout: (text) => {
      stdout += text;
    },
    stderr: (text) => {
      stderr += text;
    },
  });
  return { code, stdout, stderr };
}

function write(name: string, text: string): void {
  writeFileSync(join(repo, name), text);
}

beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), 'install-policy-'));
  write('package.json', JSON.stringify({ packageManager: 'pnpm@11.5.2' }));
  write('pnpm-workspace.yaml', workspace);
  mkdirSync(join(repo, '.github'));
  write('renovate.json', renovate);
  write('pnpm-lock.yaml', "lockfileVersion: '9.0'\n");
});

afterEach(() => {
  rmSync(repo, { recursive: true, force: true });
});

describe('run', () => {
  it('exits 0 on a repo that matches the baseline', () => {
    const result = invoke();
    expect(result.code).toBe(exitCode.pass);
    expect(result.stdout).toContain('pass');
  });

  it('exits 1 and names each drifted setting', () => {
    write('pnpm-workspace.yaml', workspace.replace('no-downgrade', 'off'));
    write('package.json', JSON.stringify({ packageManager: 'pnpm@10.0.0' }));
    const result = invoke();
    expect(result.code).toBe(exitCode.drift);
    expect(result.stdout).toContain('2 setting(s) drift');
    expect(result.stdout).toContain('trustPolicy: must be "no-downgrade"');
    expect(result.stdout).toContain('packageManager: must pin pnpm 11');
  });

  it('prints JSON with --json', () => {
    write('pnpm-workspace.yaml', workspace.replace('strictDepBuilds: true', ''));
    const result = invoke('--json');
    const report: unknown = JSON.parse(result.stdout);
    expect(report).toMatchObject({
      pass: false,
      findings: [{ setting: 'strictDepBuilds' }],
    });
  });

  it('exits 2 when pnpm-workspace.yaml is missing', () => {
    rmSync(join(repo, 'pnpm-workspace.yaml'));
    const result = invoke();
    expect(result.code).toBe(exitCode.error);
    expect(result.stderr).toContain('pnpm-workspace.yaml not found');
  });

  it('exits 1 when renovate.json is missing', () => {
    rmSync(join(repo, 'renovate.json'));
    const result = invoke();
    expect(result.code).toBe(exitCode.drift);
    expect(result.stdout).toContain('renovate.json: is missing');
  });

  it('reads .github/renovate.json too', () => {
    rmSync(join(repo, 'renovate.json'));
    write('.github/renovate.json', renovate);
    expect(invoke().code).toBe(exitCode.pass);
  });

  it('exits 1 when renovate.json does not extend the shared preset', () => {
    write('renovate.json', JSON.stringify({ extends: ['config:recommended'] }));
    const result = invoke();
    expect(result.code).toBe(exitCode.drift);
    expect(result.stdout).toContain('must extend "github>cteic/foundry"');
  });

  it('exits 1 when pnpm-lock.yaml is missing', () => {
    rmSync(join(repo, 'pnpm-lock.yaml'));
    const result = invoke();
    expect(result.code).toBe(exitCode.drift);
    expect(result.stdout).toContain('pnpm-lock.yaml: is missing');
  });

  it('exits 1 on a two-document pnpm-lock.yaml', () => {
    write('pnpm-lock.yaml', "---\nlockfileVersion: '9.0'\n---\nlockfileVersion: '9.0'\n");
    const result = invoke();
    expect(result.code).toBe(exitCode.drift);
    expect(result.stdout).toContain('pnpm-lock.yaml: holds 2 YAML documents');
  });

  it('exits 2 on an unknown flag', () => {
    const result = invoke('--fix');
    expect(result.code).toBe(exitCode.error);
    expect(result.stderr).toContain('Run install-policy --help');
  });

  it('reads another directory with --root', () => {
    const ignore = (text: string): void => {
      expect(typeof text).toBe('string');
    };
    const code = run(['--root', repo], { cwd: tmpdir(), stdout: ignore, stderr: ignore });
    expect(code).toBe(exitCode.pass);
  });
});
