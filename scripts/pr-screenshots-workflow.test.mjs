import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join, resolve } from 'node:path';
import process from 'node:process';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const workflow = parse(readFileSync(join(root, '.github/workflows/pr-screenshots.yml'), 'utf8'));
const { changes, capture, publish, comment } = workflow.jobs;

function step(job, name) {
  const found = job.steps.find((candidate) => candidate.name === name);
  assert.ok(found, `no step named ${name}`);
  return found;
}

function bash(script, env) {
  const run = spawnSync('bash', ['-c', script], {
    encoding: 'utf8',
    env: { ...process.env, ...env },
  });
  return { status: run.status, output: run.stdout + run.stderr };
}

function write(path, text = 'png') {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
}

// A repo checkout whose capture command writes the given files to $SCREENSHOTS_DIR.
function checkout(dir, files) {
  mkdirSync(dir, { recursive: true });
  for (const [name, text] of Object.entries(files)) write(join(dir, 'shots', name), text);
}

function runCapture({ head = {}, base = {}, mode = 'run', command, baselineDir = '' }) {
  const dir = mkdtempSync(join(tmpdir(), 'pr-screenshots-'));
  checkout(join(dir, 'head'), head);
  checkout(join(dir, 'base'), base);
  const env = {
    RUNNER_TEMP: dir,
    OUT: join(dir, 'out'),
    HEAD_DIR: join(dir, 'head'),
    BASE_DIR: join(dir, 'base'),
    BEFORE_MODE: mode,
    BASELINE_DIR: baselineDir,
    CAPTURE_COMMAND: command ?? 'cp -R shots/. "$SCREENSHOTS_DIR"',
  };
  const written = bash(step(capture, 'Write the capture script').run, env);
  assert.equal(written.status, 0, written.output);
  return { dir, out: env.OUT, ...bash(`bash "${dir}/capture.sh"`, env) };
}

test('the capture job runs on the runner input, which defaults to a pinned image', () => {
  assert.equal(capture['runs-on'], '${{ inputs.runner }}');
  assert.equal(workflow.on.workflow_call.inputs.runner.default, 'ubuntu-24.04');
});

test('the emulator gets the cores and RAM the caller asks for', () => {
  const emulator = step(capture, 'Capture on an Android emulator');
  assert.equal(emulator.with.cores, '${{ inputs.emulator-cores }}');
  assert.equal(emulator.with['ram-size'], '${{ inputs.emulator-ram-size }}');
  assert.equal(emulator.with.profile, '${{ inputs.emulator-profile }}');
});

test('publish looks up the exact screenshots branch, not any branch ending in its name', () => {
  const push = step(publish, 'Push the images to the pr-screenshots branch').run;
  assert.match(push, /ls-remote --exit-code origin "refs\/heads\/\$BRANCH"/);
  assert.doesNotMatch(push, /--heads origin "\$BRANCH"/);
});

test('each job holds only the token scope it needs', () => {
  assert.deepEqual(workflow.permissions, {});
  assert.deepEqual(changes.permissions, { 'pull-requests': 'read' });
  assert.deepEqual(capture.permissions, { contents: 'read' });
  assert.deepEqual(publish.permissions, { contents: 'write' });
  assert.deepEqual(comment.permissions, { 'pull-requests': 'write' });
});

test('pull requests from forks are skipped before any PR code runs', () => {
  const sameRepo = /github\.event\.pull_request\.head\.repo\.full_name == github\.repository/;
  assert.match(changes.if, sameRepo);
  assert.match(publish.if, sameRepo);
  assert.deepEqual(capture.needs, 'changes');
  for (const checkoutStep of capture.steps.filter(({ uses }) =>
    uses?.startsWith('actions/checkout')
  )) {
    assert.equal(checkoutStep.with['persist-credentials'], false);
  }
});

test('images go to the pr-screenshots branch and never to dev or main', () => {
  assert.equal(workflow.env.BRANCH, 'pr-screenshots');
  const push = step(publish, 'Push the images to the pr-screenshots branch').run;
  assert.match(push, /git push -q origin "HEAD:refs\/heads\/\$BRANCH"/);
  assert.match(push, /pr-\$PR_NUMBER\/\$HEAD_SHA/);
  assert.doesNotMatch(push, /refs\/heads\/(dev|main)|origin (dev|main)\b/);
  assert.equal(
    publish.steps.some(({ uses }) => uses?.startsWith('actions/checkout')),
    false
  );
});

test('one sticky comment carries the pr-screenshots marker', () => {
  assert.equal(comment.uses, './.github/workflows/sticky-comment.yml');
  assert.deepEqual(comment.with, { marker: 'pr-screenshots', artifact: 'pr-screenshots-comment' });
});

function matchUi(files, patterns) {
  const dir = mkdtempSync(join(tmpdir(), 'pr-screenshots-'));
  write(
    join(dir, 'bin/gh'),
    `#!/usr/bin/env bash\nprintf '%s\\n' ${files.map((f) => `'${f}'`).join(' ')}\n`
  );
  spawnSync('chmod', ['+x', join(dir, 'bin/gh')]);
  const output = join(dir, 'output');
  const run = bash(step(changes, 'Match the changed files against ui-paths').run, {
    PATH: `${join(dir, 'bin')}${delimiter}${process.env.PATH}`,
    GITHUB_OUTPUT: output,
    REPO: 'owner/repo',
    PR_NUMBER: '7',
    UI_PATHS: patterns,
  });
  assert.equal(run.status, 0, run.output);
  return readFileSync(output, 'utf8').trim();
}

test('the job runs only when a changed file matches ui-paths', () => {
  const defaults = workflow.on.workflow_call.inputs['ui-paths'].default;
  assert.equal(matchUi(['README.md', 'apps/web/src/home.tsx'], defaults), 'ui=true');
  assert.equal(matchUi(['README.md', 'package.json'], defaults), 'ui=false');
  assert.equal(matchUi(['apps/mobile/assets/logo.svg'], 'apps/mobile/*\nsrc/*'), 'ui=true');
});

test('run mode captures the head and base commits', () => {
  const { status, output, out } = runCapture({
    head: { 'home-light.png': 'new', 'flows/sign-in.webm': 'video' },
    base: { 'home-light.png': 'old' },
  });
  assert.equal(status, 0, output);
  assert.equal(readFileSync(join(out, 'after/home-light.png'), 'utf8'), 'new');
  assert.equal(readFileSync(join(out, 'before/home-light.png'), 'utf8'), 'old');
  assert.ok(existsSync(join(out, 'after/flows/sign-in.webm')));
  assert.equal(existsSync(join(out, 'raw')), false);
});

test('baselines mode reads before images from the base commit without running it', () => {
  const { status, output, out } = runCapture({
    mode: 'baselines',
    baselineDir: 'shots',
    head: { 'card.png': 'new' },
    base: { 'card.png': 'old' },
    command: 'test "$PWD" = "$HEAD_DIR" && cp -R shots/. "$SCREENSHOTS_DIR"',
  });
  assert.equal(status, 0, output);
  assert.equal(readFileSync(join(out, 'before/card.png'), 'utf8'), 'old');
  assert.equal(readFileSync(join(out, 'after/card.png'), 'utf8'), 'new');
});

test('a baseline folder outside the repo is refused', () => {
  const { status, output } = runCapture({ mode: 'baselines', baselineDir: '../secrets' });
  assert.equal(status, 1);
  assert.match(output, /baseline-directory must be a folder inside the repo/);
});

test('a failing base commit leaves before empty, a failing head commit fails', () => {
  const baseFails = runCapture({
    head: { 'a.png': 'x' },
    command: 'test "$PWD" = "$HEAD_DIR" && cp -R shots/. "$SCREENSHOTS_DIR"',
  });
  assert.equal(baseFails.status, 0, baseFails.output);
  assert.match(baseFails.output, /failed on the base commit/);
  const headFails = runCapture({ command: 'exit 3' });
  assert.equal(headFails.status, 1);
  assert.match(headFails.output, /failed on the head commit/);
});

test('links and odd names never reach the published images', () => {
  const { status, output, out } = runCapture({
    head: { 'ok.png': 'x', 'bad name.png': 'x', 'notes.txt': 'x' },
    command: `ln -s /etc/hosts shots/link.png && cp -R shots/. "$SCREENSHOTS_DIR"`,
  });
  assert.equal(status, 0, output);
  assert.ok(existsSync(join(out, 'after/ok.png')));
  assert.equal(existsSync(join(out, 'after/bad name.png')), false);
  assert.equal(existsSync(join(out, 'after/notes.txt')), false);
  assert.equal(existsSync(join(out, 'after/link.png')), false);
  assert.match(output, /Skipped bad name\.png/);
});

// The artifact is written by the job that runs PR code, so publish filters it again.
test('publish drops everything from the artifact but plain PNG and GIF names', () => {
  const dir = mkdtempSync(join(tmpdir(), 'pr-screenshots-'));
  const out = join(dir, 'out');
  write(join(out, 'after/home.png'));
  write(join(out, 'after/flows/sign-in.gif'));
  write(join(out, 'before/home.png'));
  write(join(out, 'after/x` | <img src=x> | `.png'));
  write(join(out, 'after/page.html'));
  write(join(out, 'after/run.sh'));
  write(join(out, '.github/workflows/evil.yml'));
  write(join(out, 'README.md'));
  symlinkSync('/etc/hosts', join(out, 'after/link.png'));
  const run = bash(step(publish, 'Keep only images with plain names').run, {
    RUNNER_TEMP: dir,
    OUT: out,
  });
  assert.equal(run.status, 0, run.output);
  const kept = bash('cd "$OUT" && find . -mindepth 1 ! -type d | sort', { OUT: out }).output;
  assert.equal(kept, './after/flows/sign-in.gif\n./after/home.png\n./before/home.png\n');
  assert.match(run.output, /Dropped a file from the artifact/);
});

test('publish filters the artifact before it pushes or writes the comment', () => {
  const names = publish.steps.map(({ name }) => name);
  const filter = names.indexOf('Keep only images with plain names');
  assert.notEqual(filter, -1);
  assert.ok(filter < names.indexOf('Push the images to the pr-screenshots branch'));
  assert.ok(filter < names.indexOf('Write the comment'));
});

test('the comment pairs before and after per screen and links the raw images', () => {
  const dir = mkdtempSync(join(tmpdir(), 'pr-screenshots-'));
  const out = join(dir, 'out');
  write(join(out, 'before/home.png'), 'old');
  write(join(out, 'after/home.png'), 'new');
  write(join(out, 'before/same.png'), 'same');
  write(join(out, 'after/same.png'), 'same');
  write(join(out, 'after/flows/sign-in.gif'), 'gif');
  write(join(out, 'before/gone.png'), 'old');
  const sha = 'a'.repeat(40);
  const run = bash(step(publish, 'Write the comment').run, {
    RUNNER_TEMP: dir,
    OUT: out,
    REPO: 'owner/repo',
    BRANCH: 'pr-screenshots',
    PR_NUMBER: '7',
    HEAD_SHA: sha,
    BASE_SHA: 'b'.repeat(40),
    BEFORE_MODE: 'run',
    GITHUB_STEP_SUMMARY: join(dir, 'summary'),
  });
  assert.equal(run.status, 0, run.output);
  const body = readFileSync(join(dir, 'comment/comment.md'), 'utf8');
  const raw = `https://github.com/owner/repo/blob/pr-screenshots/pr-7/${sha}`;
  assert.match(body, /^### Screenshots/);
  assert.ok(
    body.includes(`| \`home.png\` | <img alt="before" src="${raw}/before/home.png?raw=true"`)
  );
  assert.ok(
    body.includes(
      `| \`flows/sign-in.gif\` | New | <img alt="after" src="${raw}/after/flows/sign-in.gif?raw=true"`
    )
  );
  assert.ok(body.includes('| Removed |'));
  assert.match(body, /<summary>1 unchanged<\/summary>\n\n- `same\.png`/);
  assert.equal(body.includes(String.fromCharCode(0x2014)), false);
});
