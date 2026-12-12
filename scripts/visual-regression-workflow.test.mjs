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

test('git in the commit step ignores fsmonitor and hooks from the checkout', () => {
  assert.match(
    commit.run,
    /git\(\) \{ command git -c core\.fsmonitor=false -c core\.hooksPath=\/dev\/null "\$@"; \}/
  );
});
