import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { exitCode, run } from './run.ts';

const PASSING_FLOW = `# Checkout
# Source feature: features/checkout.feature

appId: com.example.app
tags: [pr]
---
- assertVisible:
    id: 'screen-checkout'
`;

let repo = '';

function check(...argv: string[]) {
  let stdout = '';
  let stderr = '';
  const code = run(argv, {
    cwd: repo,
    stdout: (text) => (stdout += text),
    stderr: (text) => (stderr += text),
  });
  return { code, stdout, stderr };
}

function write(path: string, text: string): void {
  mkdirSync(join(repo, path, '..'), { recursive: true });
  writeFileSync(join(repo, path), text);
}

describe('maestro-check', () => {
  beforeEach(() => {
    repo = mkdtempSync(join(tmpdir(), 'maestro-check-'));
    write('features/checkout.feature', 'Feature: Checkout\n');
  });

  afterEach(() => {
    rmSync(repo, { recursive: true, force: true });
  });

  it('passes when every flow follows the conventions', () => {
    write('.maestro/checkout.yaml', PASSING_FLOW);

    expect(check()).toMatchObject({
      code: exitCode.pass,
      stdout: 'maestro-check: 1 of 1 flows pass.\n',
    });
  });

  it('fails and names the file and rule when a flow breaks a rule', () => {
    write('.maestro/checkout.yaml', PASSING_FLOW.replace('checkout.feature', 'gone.feature'));

    const result = check();

    expect(result.code).toBe(exitCode.problems);
    expect(result.stderr).toContain(
      'checkout.yaml: [feature-exists] Source feature features/gone.feature'
    );
  });

  it('skips the Maestro workspace config', () => {
    write('.maestro/checkout.yaml', PASSING_FLOW);
    write('.maestro/config.yaml', 'flows:\n  - "*"\n');

    expect(check().stdout).toBe('maestro-check: 1 of 1 flows pass.\n');
  });

  it('resolves feature paths against --root', () => {
    write('mobile/.maestro/checkout.yaml', PASSING_FLOW);
    write('mobile/features/checkout.feature', 'Feature: Checkout\n');
    rmSync(join(repo, 'features'), { recursive: true });

    expect(check('mobile/.maestro', '--root', 'mobile').code).toBe(exitCode.pass);
  });

  it('reports a missing flows folder as a usage error', () => {
    expect(check('nowhere').code).toBe(exitCode.error);
  });
});
