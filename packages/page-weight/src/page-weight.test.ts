import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { measure, pageName } from './measure.ts';
import { parseBase, renderTable } from './report.ts';
import { exitCode, run } from './run.ts';

interface Result {
  code: number;
  stdout: string;
  stderr: string;
}

let root = '';

function write(path: string, text: string): void {
  const file = join(root, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
}

function gz(text: string): number {
  return gzipSync(Buffer.from(text)).byteLength;
}

function invoke(...argv: string[]): Result {
  let stdout = '';
  let stderr = '';
  const code = run(argv, {
    cwd: root,
    stdout: (text) => {
      stdout += text;
    },
    stderr: (text) => {
      stderr += text;
    },
  });
  return { code, stdout, stderr };
}

const page = '<html><head><script type="module" src="/_astro/app.js"></script></head></html>';
const script = 'console.log("hello");'.repeat(20);

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'page-weight-'));
  write('dist/index.html', page);
  write('dist/work/krang/index.html', '<html><body>Krang</body></html>');
  write('dist/404.html', '<html>404</html>');
  write('dist/_astro/app.js', script);
  write('dist/google0123abcd.html', 'google-site-verification');
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe('measure', () => {
  it('adds a page and the same-origin scripts it references, gzipped', () => {
    const rows = measure(join(root, 'dist'), { budget: 16 * 1024, ignore: [/^google/] });
    const home = rows.find((row) => row.name === '/');
    expect(home?.size).toBe(gz(page) + gz(script));
  });

  it('names pages by URL path and skips ignored files', () => {
    const rows = measure(join(root, 'dist'), { budget: 16 * 1024, ignore: [/^google/] });
    expect(rows.map((row) => row.name)).toEqual(['/404', '/', '/work/krang/']);
  });

  it('resolves relative and query-string URLs, follows static imports and deduplicates modules', () => {
    const html = `<script src="../../_astro/entry.js?v=3" type="module"></script>
    <link href='../../_astro/layout.css?v=2' rel='stylesheet'>
    <link rel='modulepreload' href='../../_astro/chunk.js'>
    <script type='module'>import '../../_astro/inline.js'</script>
    <script src="https://outside.example/_astro/remote.js"></script>`;
    const entry = `import './chunk.js?version=1'; import('./dynamic.js');`;
    const chunk = `export { x } from './recursive.js';`;
    const recursive = `import './chunk.js'; export const x = 1;`;
    const layout = '@import url("./part.css?version=2"); body{color:black}';
    const part = 'a { color: blue }';
    const inline = 'export const value = true;';
    write('dist/work/demo/index.html', html);
    write('dist/_astro/entry.js', entry);
    write('dist/_astro/chunk.js', chunk);
    write('dist/_astro/recursive.js', recursive);
    write('dist/_astro/layout.css', layout);
    write('dist/_astro/part.css', part);
    write('dist/_astro/inline.js', inline);
    write('dist/_astro/dynamic.js', 'export const delayed = true;');
    write('dist/_astro/remote.js', 'export const external = true;');

    const expected = [html, entry, chunk, recursive, layout, part, inline].reduce(
      (size, content) => size + gz(content),
      0
    );
    const rows = measure(join(root, 'dist'), { budget: expected - 1, ignore: [] });
    expect(rows.find((row) => row.name === '/work/demo/')).toEqual({
      name: '/work/demo/',
      size: expected,
      budget: expected - 1,
      status: 'FAIL',
    });
  });

  it('resolves links using a declared local HTML base', () => {
    const html = '<base href="/_astro/"><script src="app.js"></script>';
    write('dist/work/local/index.html', html);

    const rows = measure(join(root, 'dist'), { budget: 16 * 1024, ignore: [] });
    expect(rows.find((row) => row.name === '/work/local/')?.size).toBe(gz(html) + gz(script));
  });

  it('skips references it cannot parse or decode and ignores an invalid HTML base', () => {
    const html =
      '<base href="http://"><script src="/%zz.js"></script><script src="http://"></script><script src="/_astro/app.js"></script>';
    write('dist/work/broken/index.html', html);

    const rows = measure(join(root, 'dist'), { budget: 16 * 1024, ignore: [] });
    expect(rows.find((row) => row.name === '/work/broken/')?.size).toBe(gz(html) + gz(script));
  });

  it('marks a page over budget as FAIL', () => {
    const rows = measure(join(root, 'dist'), { budget: 40, ignore: [] });
    expect(rows.find((row) => row.name === '/')?.status).toBe('FAIL');
  });

  it('counts a script once when a page references it twice', () => {
    write('dist/twice.html', `${page}${page}`);
    const rows = measure(join(root, 'dist'), { budget: 16 * 1024, ignore: [] });
    expect(rows.find((row) => row.name === '/twice')?.size).toBe(gz(`${page}${page}`) + gz(script));
  });
});

describe('pageName', () => {
  it('maps index files to their folder', () => {
    expect(pageName('/b', '/b/index.html')).toBe('/');
    expect(pageName('/b', '/b/a/index.html')).toBe('/a/');
    expect(pageName('/b', '/b/a.html')).toBe('/a');
    expect(pageName('/b', '/b/reindex.html')).toBe('/reindex');
  });
});

describe('renderTable', () => {
  const rows = [{ name: '/', size: 2048, budget: 4096, status: 'PASS' as const }];

  it('shows size, budget and status', () => {
    expect(renderTable(rows)).toContain('| `/` | 2.0 kB | 4.0 kB | PASS |');
  });

  it('shows the change against a base', () => {
    expect(renderTable(rows, new Map([['/', 1024]]))).toContain('| +1.0 kB |');
    expect(renderTable(rows, new Map())).toContain('| new |');
  });
});

describe('parseBase', () => {
  it('reads name and size from each row and drops the rest', () => {
    const base = parseBase(JSON.stringify([{ name: '/', size: 10 }, { other: true }]));
    expect([...base]).toEqual([['/', 10]]);
  });

  it('rejects a file that is not a list', () => {
    expect(() => parseBase('{}')).toThrow(/not a list/);
  });
});

describe('run', () => {
  it('passes with the defaults and skips search engine verification files', () => {
    const result = invoke();
    expect(result.code).toBe(exitCode.pass);
    expect(result.stdout).not.toContain('google');
  });

  it('fails when a page is over a budget given in kB', () => {
    const result = invoke('--budget', '0.05');
    expect(result.code).toBe(exitCode.overBudget);
    expect(result.stderr).toContain('over budget');
  });

  it('writes the JSON and Markdown the bundle-size workflow reads', () => {
    invoke('--json', 'size.json', '--markdown', 'size.md');
    const rows: unknown = JSON.parse(readFileSync(join(root, 'size.json'), 'utf8'));
    expect(Array.isArray(rows)).toBe(true);
    expect(readFileSync(join(root, 'size.md'), 'utf8')).toContain('| Page |');
  });

  it('compares with a base file', () => {
    invoke('--json', 'base.json');
    expect(invoke('--base', 'base.json').stdout).toContain('no change');
  });

  it('fails when the build has no pages', () => {
    rmSync(join(root, 'dist'), { recursive: true });
    mkdirSync(join(root, 'dist'));
    expect(invoke().code).toBe(exitCode.overBudget);
  });

  it.each([
    [['--budget', 'big'], /--budget must be a positive number/],
    [['--ignore', '('], /not a valid regular expression/],
    [['--build-dir', 'missing'], /build directory not found/],
    [['--base', 'missing.json'], /cannot read --base/],
    [['--nope'], /Unknown option/],
  ])('reports a usage error for %j', (argv, message) => {
    const result = invoke(...argv);
    expect(result.code).toBe(exitCode.error);
    expect(result.stderr).toMatch(message);
  });

  it('returns the filesystem error exit code for a failed report write', () => {
    const result = invoke('--json', 'missing-parent/size.json');

    expect(result.code).toBe(exitCode.error);
    expect(result.stderr).toMatch(/missing-parent/);
  });

  it('prints help', () => {
    expect(invoke('--help').stdout).toContain('Usage: page-weight');
  });
});
