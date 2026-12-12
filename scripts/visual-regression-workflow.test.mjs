import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  existsSync,
  linkSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import process from 'node:process';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const workflow = parse(readFileSync(join(root, '.github/workflows/visual-regression.yml'), 'utf8'));
const steps = workflow.jobs.commit.steps;
const unpack = steps.find(({ name }) => name === 'Check and unpack the baselines');
const commit = steps.find(({ name }) => name === 'Commit and push the baselines');
const pattern = '\\.png$';

function archive(files, { hardLink = false } = {}) {
  const src = mkdtempSync(join(tmpdir(), 'visual-src-'));
  for (const file of files) {
    mkdirSync(dirname(join(src, file)), { recursive: true });
    writeFileSync(join(src, file), 'png');
  }
  const names = [...files];
  if (hardLink) {
    linkSync(join(src, files[0]), join(src, 'a-link.png'));
    names.unshift(files[0], 'a-link.png');
  }
  const tar = join(src, 'baselines.tar');
  const made = spawnSync('tar', ['-cf', tar, ...names], { cwd: src, encoding: 'utf8' });
  assert.equal(made.status, 0, made.stderr);
  return tar;
}

function runUnpack(tar, prepare = () => {}) {
  const dir = mkdtempSync(join(tmpdir(), 'visual-checkout-'));
  prepare(dir);
  const run = spawnSync('bash', ['-e', '-c', unpack.run], {
    cwd: dir,
    encoding: 'utf8',
    env: { ...process.env, PATTERN: pattern, ARCHIVE: tar },
  });
  return { dir, status: run.status, output: run.stdout + run.stderr };
}

test('plain baseline files unpack', () => {
  const { dir, status, output } = runUnpack(archive(['snaps/card.png']));
  assert.equal(status, 0, output);
  assert.ok(existsSync(join(dir, 'snaps/card.png')));
});

test('an archive with a hard link is refused', () => {
  const { status, output } = runUnpack(archive(['snaps/card.png'], { hardLink: true }));
  assert.equal(status, 1, output);
  assert.match(output, /holds something other than plain files/);
});

test('the type check reads the whole listing before grep runs', () => {
  assert.match(unpack.run, /types="\$\(tar -tvf "\$ARCHIVE" \| cut -c1\)"/);
  assert.match(unpack.run, /grep -qv -- '-' <<< "\$types"/);
});

test('a checkout with a symlink is refused before anything unpacks', () => {
  const { dir, status, output } = runUnpack(archive(['snaps/card.png']), (checkout) => {
    mkdirSync(join(checkout, 'elsewhere'));
    symlinkSync(join(checkout, 'elsewhere'), join(checkout, 'snaps'));
  });
  assert.equal(status, 1, output);
  assert.match(output, /holds a symlink/);
  assert.ok(!existsSync(join(dir, 'elsewhere/card.png')));
});

test('an archive entry under .git is refused whatever the pattern', () => {
  const tar = archive(['.git/config']);
  const dir = mkdtempSync(join(tmpdir(), 'visual-checkout-'));
  const run = spawnSync('bash', ['-e', '-c', unpack.run], {
    cwd: dir,
    encoding: 'utf8',
    env: { ...process.env, PATTERN: '.*', ARCHIVE: tar },
  });
  assert.equal(run.status, 1, run.stdout + run.stderr);
  assert.match(run.stdout + run.stderr, /Refusing \.git\/config/);
  assert.ok(!existsSync(join(dir, '.git/config')));
});

function runCommit(workdir, pattern) {
  const repo = mkdtempSync(join(tmpdir(), 'visual-repo-'));
  const git = (...args) => spawnSync('git', args, { cwd: repo, encoding: 'utf8' });
  git('init', '--quiet');
  const file = join(repo, workdir, 'card.spec.ts-snapshots/card.png');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, 'png');
  const run = spawnSync('bash', ['-e', '-c', commit.run], {
    cwd: repo,
    encoding: 'utf8',
    env: {
      ...process.env,
      TOKEN: 'synthetic',
      REPO: 'cteic/does-not-exist',
      HEAD_REF: 'feature',
      WORKDIR: workdir,
      PATTERN: pattern,
      OWNER_NAME: 'Test',
      OWNER_EMAIL: 'test@example.com',
      MESSAGE: 'test: update baselines',
      GIT_TERMINAL_PROMPT: '0',
      // Send the push to a missing local path, so the test needs no network.
      GIT_CONFIG_COUNT: '1',
      GIT_CONFIG_KEY_0: `url.${join(repo, 'missing')}/.insteadOf`,
      GIT_CONFIG_VALUE_0: 'https://github.com/',
    },
  });
  return run.stdout + run.stderr;
}

test('the commit step matches the pattern relative to the working directory', () => {
  const output = runCommit('fixtures/visual', '^card\\.spec\\.ts-snapshots/[^/]+\\.png$');
  assert.doesNotMatch(output, /Refusing to commit/);
  assert.match(output, /The push failed/);
});

test('the commit step still refuses a file the pattern does not match', () => {
  const output = runCommit('fixtures/visual', '^other/[^/]+\\.png$');
  assert.match(output, /Refusing to commit fixtures\/visual\/card\.spec\.ts-snapshots\/card\.png/);
});

test('git in the commit step ignores fsmonitor and hooks from the checkout', () => {
  assert.match(
    commit.run,
    /git\(\) \{ command git -c core\.fsmonitor=false -c core\.hooksPath=\/dev\/null "\$@"; \}/
  );
});
