import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join, resolve } from 'node:path';
import process from 'node:process';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const text = readFileSync(join(root, '.github/workflows/pages-deploy.yml'), 'utf8');
const workflow = parse(text);
const { build, deploy } = workflow.jobs;
const { inputs } = workflow.on.workflow_call;

function step(job, name) {
  const found = job.steps.find((candidate) => candidate.name === name);
  assert.ok(found, `no step named ${name}`);
  return found;
}

// An install or build step can change PATH for every later step of its job, so
// the token must live in a job that runs none of the repo's commands.
test('the job that runs repo commands holds no secret', () => {
  const source = JSON.stringify(build);
  assert.doesNotMatch(source, /secrets\./);
  assert.deepEqual(build.permissions, { contents: 'read' });
  assert.ok(build.steps.some(({ uses }) => uses?.startsWith('actions/checkout@')));
  assert.equal(step(build, 'Install').env.COMMAND, '${{ inputs.install-command }}');
  assert.equal(step(build, 'Build').env.COMMAND, '${{ inputs.build-command }}');
});

test('the job that holds the token checks out nothing and runs no repo command', () => {
  assert.equal(deploy.needs, 'build');
  assert.match(step(deploy, 'Deploy').env.CLOUDFLARE_API_TOKEN, /secrets\.cloudflare-api-token/);
  const uses = deploy.steps.flatMap((candidate) => candidate.uses ?? []);
  assert.equal(uses.length, 2);
  assert.match(uses[0], /^actions\/download-artifact@[0-9a-f]{40}$/);
  assert.match(uses[1], /^actions\/upload-artifact@[0-9a-f]{40}$/);
  const source = JSON.stringify(deploy);
  assert.doesNotMatch(source, /inputs\.(install|build)-command/);
  assert.doesNotMatch(source, /pnpm|setup-node/);
});

test('the deploy job uploads the folder the build job made', () => {
  const upload = build.steps.find(({ uses }) => uses?.startsWith('actions/upload-artifact@'));
  const download = deploy.steps.find(({ uses }) => uses?.startsWith('actions/download-artifact@'));
  assert.equal(upload.with.path, '${{ inputs.build-dir }}');
  assert.equal(upload.with['if-no-files-found'], 'error');
  assert.equal(upload.with['include-hidden-files'], true);
  assert.equal(download.with.name, upload.with.name);
  assert.equal(download.with.path, '${{ github.workspace }}/site');
  assert.match(step(deploy, 'Deploy').run, /pages deploy site \\\n/);
});

test('the default install runs no dependency scripts', () => {
  assert.equal(
    inputs['install-command'].default,
    'pnpm install --frozen-lockfile --ignore-scripts'
  );
});

test('every input and output a caller can pass is still there', () => {
  assert.deepEqual(Object.keys(inputs), [
    'project-name',
    'build-dir',
    'build-command',
    'install-command',
    'node-version',
    'pnpm-version',
    'wrangler-version',
    'comment',
    'preview-paths',
    'timeout-minutes',
  ]);
  assert.deepEqual(Object.keys(workflow.on.workflow_call.secrets), [
    'cloudflare-api-token',
    'cloudflare-account-id',
  ]);
  assert.equal(workflow.on.workflow_call.outputs.url.value, '${{ jobs.deploy.outputs.url }}');
  assert.equal(deploy.name, 'Deploy to Cloudflare Pages');
});

// Runs the compile step with a stand-in npx that records its arguments and
// writes the files wrangler would write.
function compile({ functions, worker = false, routes = false }) {
  const dir = mkdtempSync(join(tmpdir(), 'pages-deploy-'));
  const bin = join(dir, 'bin');
  mkdirSync(bin);
  mkdirSync(join(dir, 'dist'));
  if (functions) mkdirSync(join(dir, 'functions'));
  if (worker) writeFileSync(join(dir, 'dist/_worker.js'), 'own worker');
  if (routes) writeFileSync(join(dir, 'dist/_routes.json'), 'own routes');
  writeFileSync(
    join(bin, 'npx'),
    [
      '#!/usr/bin/env bash',
      'printf \'%s\\n\' "$*" > "$RUNNER_TEMP/npx-args"',
      'while [ "$#" -gt 0 ]; do',
      '  case "$1" in',
      '    --outdir) mkdir -p "$2" && echo bundle > "$2/index.js"; shift ;;',
      '    --output-routes-path) echo generated > "$2"; shift ;;',
      '  esac',
      '  shift',
      'done',
      '',
    ].join('\n'),
    { mode: 0o755 }
  );
  const run = spawnSync('bash', ['-c', step(build, 'Compile the Pages Functions').run], {
    cwd: dir,
    encoding: 'utf8',
    env: {
      ...process.env,
      PATH: `${bin}${delimiter}${process.env.PATH ?? ''}`,
      RUNNER_TEMP: dir,
      BUILD_DIR: 'dist',
      WRANGLER_VERSION: '4.169.1',
    },
  });
  const args = existsSync(join(dir, 'npx-args')) ? readFileSync(join(dir, 'npx-args'), 'utf8') : '';
  return { dir, status: run.status, output: run.stdout + run.stderr, args };
}

test('a functions folder is compiled into the build folder with the pinned wrangler', () => {
  const { dir, status, output, args } = compile({ functions: true });
  assert.equal(status, 0, output);
  assert.match(args, /^--yes wrangler@4\.169\.1 pages functions build functions /);
  assert.equal(readFileSync(join(dir, 'dist/_worker.js/index.js'), 'utf8'), 'bundle\n');
  assert.equal(readFileSync(join(dir, 'dist/_routes.json'), 'utf8'), 'generated\n');
});

test('a _routes.json the repo wrote is kept', () => {
  const { dir, status, output } = compile({ functions: true, routes: true });
  assert.equal(status, 0, output);
  assert.equal(readFileSync(join(dir, 'dist/_routes.json'), 'utf8'), 'own routes');
});

test('nothing is compiled with no functions folder or with a _worker.js already built', () => {
  assert.equal(compile({ functions: false }).args, '');
  const built = compile({ functions: true, worker: true });
  assert.equal(built.status, 0, built.output);
  assert.equal(built.args, '');
  assert.equal(readFileSync(join(built.dir, 'dist/_worker.js'), 'utf8'), 'own worker');
});
