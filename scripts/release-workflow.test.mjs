import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import process from 'node:process';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const workflow = readFileSync(resolve(here, '../.github/workflows/release.yml'), 'utf8');

function job(name) {
  const start = workflow.indexOf(`\n  ${name}:\n`);
  assert.notEqual(start, -1, `job ${name} not found`);
  const next = workflow.slice(start + 1).search(/\n {2}[a-z-]+:\n/);
  return next === -1 ? workflow.slice(start) : workflow.slice(start, start + 1 + next);
}

// changeset version formats the changelogs with Prettier, and the repo's Prettier config
// loads @cteic/prettier-config from dist, so the packages must be built first.
test('the version job builds the packages before changeset version runs', () => {
  const version = job('version');
  const build = version.indexOf('run: pnpm build');
  assert.notEqual(build, -1, 'version job has no pnpm build step');
  assert.ok(build < version.indexOf('changesets/action/version'));
});

// changeset version exits 1 when there is nothing to release, which failed every push to dev
// that followed a merged version PR.
function pendingCheck() {
  const version = job('version');
  const match = version.match(/id: pending\n\s+run: \|\n((?:\s{10}.*\n)+)/);
  assert.ok(match, 'version job has no pending changesets check');
  return match[1].replace(/^ {10}/gm, '');
}

// A fake pnpm stands in for `changeset status`: it writes the given releases to the --output file.
function runPendingCheck(releases) {
  const dir = mkdtempSync(join(tmpdir(), 'pending-'));
  const bin = join(dir, 'bin');
  mkdirSync(bin);
  writeFileSync(
    join(bin, 'pnpm'),
    [
      '#!/usr/bin/env bash',
      'for arg in "$@"; do case "$arg" in --output=*) out="${arg#--output=}";; esac; done',
      'printf \'%s\' "$STATUS" > "$out"',
      '',
    ].join('\n'),
    { mode: 0o755 }
  );
  const output = join(dir, 'output');
  writeFileSync(output, '');
  const result = spawnSync('bash', ['-e', '-c', pendingCheck()], {
    cwd: dir,
    env: {
      ...process.env,
      PATH: `${bin}:${process.env.PATH ?? ''}`,
      GITHUB_OUTPUT: output,
      RUNNER_TEMP: dir,
      STATUS: JSON.stringify({ changesets: [], releases }),
    },
  });
  assert.equal(result.status, 0, String(result.stderr));
  return readFileSync(output, 'utf8').trim();
}

test('the pending check finds a changeset that releases a package', () => {
  assert.equal(runPendingCheck([{ name: '@cteic/eslint-config', type: 'patch' }]), 'found=true');
});

test('the pending check finds nothing when no package would be released', () => {
  assert.equal(runPendingCheck([]), 'found=false');
});

// A changeset for a private package is never consumed, because private packages are not
// versioned. Counting files opened an empty version PR on every push to dev.
test('the pending check counts releases, not changeset files', () => {
  assert.match(pendingCheck(), /changeset status --output=/);
  assert.doesNotMatch(pendingCheck(), /find \.changeset/);
});

test('dependencies are installed before the pending check runs', () => {
  const version = job('version');
  const install = version.indexOf('run: pnpm install --frozen-lockfile');
  assert.notEqual(install, -1, 'version job has no install step');
  assert.ok(install < version.indexOf('id: pending'));
});

test('changeset version runs only when changesets are pending', () => {
  const version = job('version');
  const step = version.slice(
    version.lastIndexOf('- if:', version.indexOf('changesets/action/version'))
  );
  assert.match(step, /^- if: steps\.pending\.outputs\.found == 'true'\n/);
});

test('the changeset gate skips the dev to main release PR', () => {
  const ci = readFileSync(resolve(here, '../.github/workflows/ci.yml'), 'utf8');
  assert.match(ci, /!\(github\.head_ref == 'dev' && github\.base_ref == 'main'\)/);
});

// The tests run every dev dependency. A job that can mint the npm token or push must not run them.
test('the job that publishes runs no tests, and waits for the job that does', () => {
  const publish = job('publish');
  assert.match(publish, /id-token: write/);
  assert.doesNotMatch(publish, /pnpm test/);
  assert.match(publish, /\n {4}needs: test\n/);
  assert.ok(publish.indexOf('run: pnpm build') < publish.indexOf('changesets/action/publish'));
  const tests = job('test');
  assert.match(tests, /run: pnpm test/);
  assert.match(tests, /permissions:\n {6}contents: read\n {4}steps:/);
  assert.doesNotMatch(tests, /id-token|contents: write/);
});

test('actionlint is downloaded as a release archive with a pinned checksum', () => {
  const ci = readFileSync(resolve(here, '../.github/workflows/ci.yml'), 'utf8');
  assert.doesNotMatch(ci, /bash <\(curl/);
  assert.match(
    ci,
    /SHA256: [0-9a-f]{64}\n(?:.*\n)+?.*actionlint_\$\{VERSION\}_linux_amd64\.tar\.gz/
  );
  assert.match(ci, /sha256sum --check --strict\n\s+tar -xzf "\$archive" actionlint/);
});
