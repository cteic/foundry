import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import process from 'node:process';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const path = join(root, '.github/workflows/release-please.yml');
const { steps } = parse(readFileSync(path, 'utf8')).jobs.release;
const manifest = '.release-please-manifest.json';

function step(name) {
  const found = steps.find((candidate) => candidate.name === name);
  assert.ok(found, `no step named ${name}`);
  return found;
}

function git(cwd, ...args) {
  const identity = ['-c', 'user.name=Test', '-c', 'user.email=test@example.com'];
  const result = spawnSync('git', [...identity, ...args], { cwd, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
}

function commitVersion(repo, version) {
  writeFileSync(join(repo, manifest), JSON.stringify({ '.': version }));
  git(repo, 'add', '.');
  git(repo, 'commit', '--quiet', '--allow-empty', '-m', `chore: release ${version}`);
}

// Runs the workflow's own script with main checked out.
function shipped({ dev, main }) {
  const repo = mkdtempSync(join(tmpdir(), 'release-please-'));
  git(repo, 'init', '--quiet');
  commitVersion(repo, dev);
  git(repo, 'update-ref', 'refs/remotes/origin/dev', 'HEAD');
  commitVersion(repo, main);
  const output = join(repo, 'output');
  const result = spawnSync(
    'bash',
    ['-e', '-c', step('Check that the version on dev has reached main').run],
    {
      cwd: repo,
      encoding: 'utf8',
      env: { ...process.env, GITHUB_OUTPUT: output, MANIFEST: manifest },
    }
  );
  assert.equal(result.status, 0, result.stderr);
  return readFileSync(output, 'utf8').trim();
}

test('a version that reached main is tagged', () => {
  assert.equal(shipped({ dev: '1.1.0', main: '1.1.0' }), 'found=true');
});

test('a hotfix on main does not tag a version still waiting on dev', () => {
  assert.equal(shipped({ dev: '1.1.0', main: '1.0.0' }), 'found=false');
});

test('only the gated step can tag, and a push to dev never does', () => {
  const tag = step('Tag the version that shipped');
  assert.equal(tag.if, "steps.shipped.outputs.found == 'true'");
  assert.equal(
    step('Check that the version on dev has reached main').if,
    "github.ref_name == 'main'"
  );
  const tagging = steps.filter(
    ({ uses, with: inputs }) =>
      uses?.startsWith('googleapis/release-please-action@') &&
      inputs['skip-github-release'] !== true
  );
  assert.deepEqual(tagging, [tag]);
});

test('an empty token fails with a message that says what to do', () => {
  const result = spawnSync('bash', ['-e', '-c', step('Check the release token').run], {
    encoding: 'utf8',
    env: { ...process.env, GH_TOKEN: '' },
  });
  assert.equal(result.status, 1);
  assert.match(result.stdout, /release token is empty/);
});
