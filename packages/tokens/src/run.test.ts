import { describe, expect, it } from 'vitest';

import { run } from './run.ts';

function runWith(args: readonly string[], files: Record<string, string> = {}) {
  let stdout = '';
  let stderr = '';
  const exitCode = run(args, {
    stdout: (text) => {
      stdout += text;
    },
    stderr: (text) => {
      stderr += text;
    },
    readFile: (path) => files[path],
    writeFile: (path, text) => {
      files[path] = text;
    },
  });
  return { exitCode, stdout, stderr, files };
}

const productThemes = JSON.stringify([
  { name: 'desk-light', label: 'Desk light', mode: 'light', neutral: 'sand', accent: 'amber' },
  { name: 'desk-dark', label: 'Desk dark', mode: 'dark', neutral: 'sand', accent: 'amber' },
]);

it('prints every preset theme, with indigo light as the default', () => {
  const { exitCode, stdout: css, stderr } = runWith(['css']);

  expect(stderr).toBe('');

  expect(exitCode).toBe(0);
  expect(css).toContain(':root {');
  expect(css.match(/\[data-cteic-theme='[a-z-]+'\] \{/g)).toHaveLength(8);
  expect(css.indexOf("'indigo-light'")).toBeLessThan(css.indexOf("'jade-light'"));
});

it.each([[[]], [['yaml']]])('prints the usage and fails for arguments %j', (args) => {
  const { exitCode, stdout, stderr } = runWith(args);

  expect(exitCode).toBe(1);
  expect(stdout).toBe('');
  expect(stderr).toContain('Usage: cteic-tokens <css|json|swift|kotlin|rust|go>');
});

describe('--themes', () => {
  it('writes only the product themes', () => {
    const { exitCode, stdout, stderr } = runWith(['rust', '--themes', 't.json'], {
      't.json': productThemes,
    });

    expect(stderr).toBe('');
    expect(exitCode).toBe(0);
    expect(stdout).toContain('pub mod theme_desk_light {');
    expect(stdout).toContain('pub mod theme_desk_dark {');
    expect(stdout).not.toContain('theme_indigo_light');
  });

  it.each([
    ['not JSON', '{', 'not valid JSON'],
    ['an empty list', '[]', 'Expected a non-empty JSON array'],
    [
      'an unknown accent',
      '[{"name":"a","label":"A","mode":"light","neutral":"sand","accent":"gold-ish"}]',
      't.json: [0].accent: expected one of amber,',
    ],
    [
      'a bad override',
      '[{"name":"a","label":"A","mode":"dark","neutral":"sand","accent":"amber","overrides":{"primary":"red"}}]',
      't.json: [0].overrides.primary: expected a hex colour',
    ],
    [
      'an unknown role',
      '[{"name":"a","label":"A","mode":"dark","neutral":"sand","accent":"amber","overrides":{"brand":"#123456"}}]',
      't.json: [0].overrides.brand: unknown role',
    ],
    [
      'a misspelt option',
      '[{"name":"a","label":"A","mode":"dark","neutral":"sand","accent":"amber","acent":"red"}]',
      't.json: [0].acent: unknown option',
    ],
  ])('rejects %s with a clear error', (_, text, message) => {
    const { exitCode, stdout, stderr } = runWith(['json', '--themes', 't.json'], {
      't.json': text,
    });

    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(stderr).toContain(message);
  });

  it('prints a generator error instead of a stack trace', () => {
    const twins = productThemes.replace('desk-dark', 'desk_light');
    const { exitCode, stderr } = runWith(['rust', '--themes', 't.json'], { 't.json': twins });

    expect(exitCode).toBe(1);
    expect(stderr).toContain('duplicate generated identifier: theme_desk_light');
  });

  it('reports contrast failures, and fails on them only with --strict', () => {
    const files = {
      't.json': JSON.stringify([
        {
          name: 'faint',
          label: 'Faint',
          mode: 'light',
          neutral: 'gray',
          accent: 'blue',
          overrides: { onPrimary: '#ffffff', primary: '#cccccc' },
        },
      ]),
    };

    const loose = runWith(['css', '--themes', 't.json'], files);
    expect(loose.exitCode).toBe(0);
    expect(loose.stderr).toContain('faint: onPrimary on primary is 1.61:1, needs 4.5:1');

    expect(runWith(['css', '--themes', 't.json', '--strict'], files).exitCode).toBe(1);
  });
});

describe('--out and --check', () => {
  it('writes the file, then passes --check until the themes change', () => {
    const files: Record<string, string> = { 't.json': productThemes };

    expect(runWith(['rust', '--themes', 't.json', '--out', 'tokens.rs'], files).stdout).toBe('');
    expect(files['tokens.rs']).toContain('pub struct Rgb');
    expect(
      runWith(['rust', '--themes', 't.json', '--out', 'tokens.rs', '--check'], files)
    ).toMatchObject({
      exitCode: 0,
      stderr: '',
    });

    files['t.json'] = productThemes.replaceAll('amber', 'jade');
    const stale = runWith(['rust', '--themes', 't.json', '--out', 'tokens.rs', '--check'], files);
    expect(stale.exitCode).toBe(1);
    expect(stale.stderr).toContain('tokens.rs is out of date');
    expect(files['tokens.rs']).toContain('pub mod theme_desk_light');
  });

  it('fails --check when the file is missing, and --check without --out', () => {
    expect(runWith(['go', '--out', 'missing.go', '--check']).exitCode).toBe(1);
    expect(runWith(['go', '--check']).stderr).toContain('--check needs --out');
  });
});
