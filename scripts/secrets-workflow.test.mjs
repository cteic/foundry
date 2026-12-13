import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import process from 'node:process';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const workflow = parse(readFileSync(join(root, '.github/workflows/secrets.yml'), 'utf8'));
const step = workflow.jobs.gitleaks.steps.find(({ name }) => name === 'Scan the commits');

function runScan(event) {
  const dir = mkdtempSync(join(tmpdir(), 'secrets-scan-'));
  const log = join(dir, 'gitleaks.log');
  writeFileSync(
    join(dir, 'gitleaks'),
    ['#!/usr/bin/env bash', `printf '%s\\n' "$@" > '${log}'`].join('\n')
  );
  chmodSync(join(dir, 'gitleaks'), 0o755);
  const run = spawnSync('bash', ['-e', '-c', step.run], {
    cwd: dir,
    encoding: 'utf8',
    env: {
      ...process.env,
      RUNNER_TEMP: dir,
      EVENT: event,
      BASE_SHA: 'b'.repeat(40),
      HEAD_SHA: 'h'.repeat(40),
      CONFIG: '',
    },
  });
  assert.equal(run.status, 0, run.stderr);
  return readFileSync(log, 'utf8').split('\n');
}

test('a pull request scans its own commits, merge commits included', () => {
  assert.ok(
    runScan('pull_request').includes(
      `--log-opts=--diff-merges=remerge ${'b'.repeat(40)}..${'h'.repeat(40)}`
    )
  );
});

test('any other event scans the whole history, merge commits included', () => {
  assert.ok(runScan('push').includes('--log-opts=--diff-merges=remerge --full-history --all'));
});
