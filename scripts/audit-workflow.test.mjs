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
const workflow = parse(readFileSync(join(root, '.github/workflows/audit.yml'), 'utf8'));
const report = workflow.jobs.report;
const step = report.steps.find(({ name }) => name === 'Open or update the issue');

function fakeGh(dir, openIssues) {
  const pages = [openIssues.slice(0, 100), openIssues.slice(100)];
  const log = join(dir, 'gh.log');
  const gh = join(dir, 'gh');
  writeFileSync(
    gh,
    [
      '#!/usr/bin/env bash',
      `printf '%s\\n' "$*" >> '${log}'`,
      `if [ "$1" = 'api' ]; then printf '%s' '${JSON.stringify(pages)}'; fi`,
    ].join('\n')
  );
  chmodSync(gh, 0o755);
  return log;
}

function runReport({ openIssues, title = 'Dependency audit failed' }) {
  const dir = mkdtempSync(join(tmpdir(), 'audit-report-'));
  const log = fakeGh(dir, openIssues);
  const run = spawnSync('bash', ['-e', '-c', step.run], {
    cwd: dir,
    encoding: 'utf8',
    env: {
      ...process.env,
      PATH: `${dir}:${process.env.PATH}`,
      GH_REPO: 'cteic/example',
      TITLE: title,
      EVENT: 'schedule',
      REF: 'dev',
      RUN_URL: 'https://github.com/cteic/example/actions/runs/1',
    },
  });
  return { run, calls: readFileSync(log, 'utf8') };
}

test('the issue job runs only after a failed scheduled or manual run', () => {
  assert.deepEqual(report.needs, 'audit');
  assert.match(report.if, /failure\(\)/);
  assert.match(report.if, /github\.event_name == 'schedule'/);
  assert.match(report.if, /github\.event_name == 'workflow_dispatch'/);
  assert.doesNotMatch(report.if, /pull_request/);
  assert.deepEqual(report.permissions, { issues: 'write' });
});

test('a failed run with no open issue opens one', () => {
  const { run, calls } = runReport({ openIssues: [] });
  assert.equal(run.status, 0, run.stderr);
  assert.match(calls, /^issue create --title Dependency audit failed --body /m);
  assert.match(calls, /actions\/runs\/1/);
  assert.doesNotMatch(calls, /issue comment/);
});

test('a failed run with the issue open comments on it instead', () => {
  const { run, calls } = runReport({
    openIssues: [
      { number: 7, title: 'Dependency audit failed in the docs' },
      { number: 12, title: 'Dependency audit failed' },
    ],
  });
  assert.equal(run.status, 0, run.stderr);
  assert.match(calls, /^issue comment 12 --body /m);
  assert.doesNotMatch(calls, /issue create/);
});

test('a title is read as text, never run as shell', () => {
  const { run, calls } = runReport({ openIssues: [], title: 'Audit $(touch pwned) failed' });
  assert.equal(run.status, 0, run.stderr);
  assert.match(calls, /--title Audit \$\(touch pwned\) failed/);
});

test('a title with search qualifiers still finds the open issue', () => {
  const title = 'Dependency audit is:closed';
  const { run, calls } = runReport({ openIssues: [{ number: 4, title }], title });
  assert.equal(run.status, 0, run.stderr);
  assert.doesNotMatch(calls, /--search/);
  assert.match(calls, /^issue comment 4 --body /m);
});

test('every page of open issues is read, and pull requests are skipped', () => {
  const title = 'Dependency audit failed';
  const others = Array.from({ length: 150 }, (_, i) => ({ number: i + 1, title: `Other ${i}` }));
  const { run, calls } = runReport({
    openIssues: [...others, { number: 300, title, pull_request: {} }, { number: 301, title }],
  });
  assert.equal(run.status, 0, run.stderr);
  assert.match(calls, /^api --paginate --slurp repos\/cteic\/example\/issues\?state=open/m);
  assert.match(calls, /^issue comment 301 --body /m);
});
