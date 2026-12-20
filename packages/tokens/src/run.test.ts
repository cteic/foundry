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
      'alpha on an opaque role',
      '[{"name":"a","label":"A","mode":"dark","neutral":"sand","accent":"amber","overrides":{"accent":"#12345678"}}]',
      't.json: [0].overrides.accent: expected a hex colour',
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

  it('takes an accent override, and alpha on the scrim', () => {
    const themes = JSON.stringify([
      {
        name: 'desk',
        label: 'Desk',
        mode: 'light',
        neutral: 'sand',
        accent: 'amber',
        overrides: { accent: '#0f766e', scrim: '#00000080' },
      },
    ]);
    const { exitCode, stdout, stderr } = runWith(['css', '--themes', 't.json', '--strict'], {
      't.json': themes,
    });

    expect(stderr).toBe('');
    expect(exitCode).toBe(0);
    expect(stdout).toContain('--cteic-color-accent: #0f766e;');
    expect(stdout).toContain('--cteic-color-on-accent: #ffffff;');
    expect(stdout).toContain('--cteic-color-scrim: #00000080;');
  });

  it.each(['css', 'json'])('rejects duplicate theme names for %s before emitting', (format) => {
    const twins = JSON.stringify([
      { name: 'desk-light', label: 'Desk light', mode: 'light', neutral: 'sand', accent: 'amber' },
      { name: 'desk-light', label: 'Desk dark', mode: 'dark', neutral: 'sand', accent: 'jade' },
    ]);
    const files = { 't.json': twins, 'tokens.out': 'existing tokens' };

    expect(runWith([format, '--themes', 't.json', '--out', 'tokens.out'], files)).toMatchObject({
      exitCode: 1,
      stdout: '',
      stderr: 't.json: [1].name: duplicate theme name "desk-light" (first used at [0].name)\n',
    });
    expect(files['tokens.out']).toBe('existing tokens');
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

    expect(loose.stdout).toContain(':root {');

    const strict = runWith(['css', '--themes', 't.json', '--strict'], files);
    expect(strict).toMatchObject({ exitCode: 1, stdout: '', stderr: loose.stderr });

    const withOutput = { ...files, 'tokens.css': 'existing tokens' };
    const args = ['css', '--themes', 't.json', '--strict', '--out', 'tokens.css'];
    expect(runWith(args, withOutput)).toMatchObject({
      exitCode: 1,
      stdout: '',
      stderr: loose.stderr,
    });
    expect(withOutput['tokens.css']).toBe('existing tokens');
    expect(runWith([...args, '--check'], withOutput)).toMatchObject({
      exitCode: 1,
      stderr: loose.stderr,
    });
  });
});

describe('--out and --check', () => {
  it('writes the file, then passes --check until the themes change', () => {
    const files: Record<string, string> = { 't.json': productThemes };

    expect(runWith(['rust', '--themes', 't.json', '--out', 'tokens.rs'], files).stdout).toBe('');
    expect(files['tokens.rs']).toContain('pub struct Rgb');
    expect(
      runWith(['rust', '--themes', 't.json', '--out', 'tokens.rs', '--check', '--strict'], files)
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
