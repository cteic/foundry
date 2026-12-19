import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join, resolve } from 'node:path';
import process from 'node:process';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

const here = dirname(fileURLToPath(import.meta.url));
const workflow = parse(readFileSync(resolve(here, '../.github/workflows/maestro.yml'), 'utf8'));
const writeRunner = workflow.jobs.run.steps.find((step) => step.name === 'Write the flow runner');

const unreachable =
  '<failure>maestro.DeviceUnreachableException: Device became unreachable\n\tat x';
const assertion = '<failure>Assertion is false: id: screen-home is visible';

function report(failures) {
  return `<testsuites>\n${failures.map((failure) => `${failure}</failure>`).join('\n')}\n</testsuites>`;
}

// A stand-in for maestro. Each attempt is { status, report, stdout }, in the order they run.
function runFlows(attempts, { platform = 'ios', breakMove = false } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'maestro-'));
  const bin = join(dir, 'bin');
  const output = join(dir, 'output');
  mkdirSync(bin);
  mkdirSync(output);
  writeFileSync(join(output, 'services.log'), 'ready');
  attempts.forEach((attempt, index) => {
    writeFileSync(join(dir, `stdout-${index + 1}`), attempt.stdout ?? '');
    writeFileSync(join(dir, `status-${index + 1}`), String(attempt.status));
    if (attempt.report) writeFileSync(join(dir, `report-${index + 1}`), attempt.report);
  });
  writeFileSync(
    join(bin, 'maestro'),
    `#!/usr/bin/env bash
echo "$*" >> "$RUNNER_TEMP/calls"
n=$(wc -l < "$RUNNER_TEMP/calls" | tr -d ' ')
cat "$RUNNER_TEMP/stdout-$n"
if [[ -f "$RUNNER_TEMP/report-$n" ]]; then cp "$RUNNER_TEMP/report-$n" "$MAESTRO_OUTPUT/report.xml"; fi
exit "$(cat "$RUNNER_TEMP/status-$n")"
`,
    { mode: 0o755 }
  );
  if (breakMove) writeFileSync(join(bin, 'mv'), '#!/usr/bin/env bash\nexit 1\n', { mode: 0o755 });
  const env = {
    ...process.env,
    PATH: `${bin}${delimiter}${process.env.PATH}`,
    RUNNER_TEMP: dir,
    MAESTRO_OUTPUT: output,
    FLOWS_DIRECTORY: '.maestro',
    INCLUDE_TAGS: 'pr',
    PLATFORM: platform,
  };
  const written = spawnSync('bash', ['-e', '-c', writeRunner.run], { env, encoding: 'utf8' });
  assert.equal(written.status, 0, written.stderr);
  const result = spawnSync('bash', [join(dir, 'run-flows.sh'), '--device', 'UDID'], {
    env,
    encoding: 'utf8',
  });
  return {
    status: result.status,
    stdout: result.stdout,
    calls: readFileSync(join(dir, 'calls'), 'utf8').trim().split('\n'),
    output,
  };
}

test('flows that pass run once', () => {
  const run = runFlows([{ status: 0, report: report([]) }]);
  assert.equal(run.status, 0);
  assert.equal(run.calls.length, 1);
  assert.match(run.calls[0], /^--device UDID test \.maestro .*--include-tags pr$/);
});

test('flows run again when the iOS driver died, and the first logs are kept', () => {
  const run = runFlows([
    { status: 1, report: report([unreachable, unreachable]) },
    { status: 0, report: report([]) },
  ]);
  assert.equal(run.status, 0);
  assert.equal(run.calls.length, 2);
  assert.equal(run.calls[0], run.calls[1]);
  assert.match(run.stdout, /::warning::/);
  assert.match(readFileSync(join(run.output, 'first-attempt/report.xml'), 'utf8'), /Unreachable/);
  assert.doesNotMatch(readFileSync(join(run.output, 'report.xml'), 'utf8'), /Unreachable/);
  assert.ok(existsSync(join(run.output, 'services.log')));
});

test('flows run again when the iOS driver never started', () => {
  const stdout = 'xcuitest.installer.LocalXCTestInstaller$IOSDriverTimeoutException: not ready\n';
  const run = runFlows([
    { status: 1, stdout },
    { status: 0, report: report([]) },
  ]);
  assert.equal(run.status, 0);
  assert.equal(run.calls.length, 2);
  const firstLog = readFileSync(join(run.output, 'first-attempt/maestro-cli.log'), 'utf8');
  assert.match(firstLog, /IOSDriverTimeoutException/);
});

test('flows do not run again when the first logs cannot be kept', () => {
  const run = runFlows([{ status: 1, report: report([unreachable]) }], { breakMove: true });
  assert.notEqual(run.status, 0);
  assert.equal(run.calls.length, 1);
});

test('a driver that dies twice fails the run', () => {
  const died = { status: 1, report: report([unreachable]) };
  const run = runFlows([died, died]);
  assert.equal(run.status, 1);
  assert.equal(run.calls.length, 2);
});

test('a real failure in the second attempt fails the run', () => {
  const run = runFlows([
    { status: 1, report: report([unreachable]) },
    { status: 1, report: report([assertion]) },
  ]);
  assert.equal(run.status, 1);
  assert.equal(run.calls.length, 2);
});

test('a failed assertion is never retried, even when the driver died later', () => {
  for (const failures of [[assertion], [assertion, unreachable]]) {
    const run = runFlows([{ status: 1, report: report(failures) }]);
    assert.equal(run.status, 1);
    assert.equal(run.calls.length, 1);
  }
});

test('a run that fails without a report for another reason is not retried', () => {
  const run = runFlows([{ status: 2, stdout: 'Flow file does not exist\n' }]);
  assert.equal(run.status, 2);
  assert.equal(run.calls.length, 1);
});

test('Android flows are never retried', () => {
  const run = runFlows([{ status: 1, report: report([unreachable]) }], { platform: 'android' });
  assert.equal(run.status, 1);
  assert.equal(run.calls.length, 1);
});
