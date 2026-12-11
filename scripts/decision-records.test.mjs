import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

// The marketing site template ships copies of the record templates. These
// tests fail when a copy drifts, or when the template's own records break the
// standard a new site is checked against.

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const site = join(root, 'templates', 'marketing-site');
const cli = join(root, 'packages', 'decision-records', 'dist', 'cli.js');

for (const file of ['docs/adr/template.md', 'docs/rfcs/template.md']) {
  test(`the marketing site template's ${file} matches foundry's`, () => {
    assert.equal(readFileSync(join(site, file), 'utf8'), readFileSync(join(root, file), 'utf8'));
  });
}

test("the marketing site template's records pass the strict check", () => {
  const report = execFileSync('node', [cli, '--strict'], { cwd: site, encoding: 'utf8' });
  assert.match(report, /^decision-records: PASS\n {2}1 ADR in docs\/adr/);
});
