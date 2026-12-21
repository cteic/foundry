import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { check, defaultIgnore, type Finding } from './check.ts';
import { blockedCrawlers } from './robots.ts';
import { exitCode, run } from './run.ts';

interface Result {
  code: number;
  stdout: string;
  stderr: string;
}

interface PageParts {
  title?: string;
  description?: string;
  head?: string;
  body?: string;
}

let root = '';

function write(path: string, text: string): void {
  const file = join(root, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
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

const fullHead = `
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <link rel="canonical" href="https://example.com/" />
  <link rel="icon" href="/favicon.svg" />
  <meta property="og:title" content="Example" />
  <meta property="og:description" content="An example." />
  <meta property="og:type" content="website" />
  <meta property="og:url" content="https://example.com/" />
  <meta property="og:image" content="https://example.com/og.png" />
  <meta name="twitter:card" content="summary_large_image" />
  <script type="application/ld+json">{"@type":"WebSite"}</script>`;

function page({
  title = 'Example',
  description = 'An example.',
  head = fullHead,
  body,
}: PageParts): string {
  return `<!doctype html><html lang="en"><head><title>${title}</title>
  <meta name="description" content="${description}" />${head}</head>
  <body><main><h1>${title}</h1>${body ?? '<a href="/work/">All work</a>'}</main></body></html>`;
}

function findings(): Finding[] {
  return check(join(root, 'dist'), { ignore: defaultIgnore, skip: new Set() });
}

function rules(): string[] {
  return findings().map((finding) => `${finding.page} ${finding.rule}`);
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'site-check-'));
  write('dist/index.html', page({}));
  write('dist/work/index.html', page({ title: 'Work', description: 'All the work.' }));
  write('dist/work/krang/index.html', page({ title: 'Krang', description: 'A case study.' }));
  write('dist/robots.txt', 'User-agent: *\nAllow: /\n\nSitemap: https://example.com/sitemap.xml\n');
  write('dist/sitemap.xml', '<urlset></urlset>');
  write('dist/llms.txt', '# Example\n\n> An example site.\n');
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe('check', () => {
  it('passes a complete build', () => {
    expect(findings()).toEqual([]);
  });

  it('reports each missing discovery tag on an indexed page', () => {
    write(
      'dist/index.html',
      page({ head: '<meta name="viewport" content="width=device-width" />' })
    );

    expect(rules()).toEqual([
      '/ canonical',
      '/ open-graph',
      '/ open-graph',
      '/ open-graph',
      '/ open-graph',
      '/ open-graph',
      '/ twitter-card',
      '/ icon',
      '/ json-ld',
    ]);
  });

  it('rejects a relative og:image', () => {
    write(
      'dist/index.html',
      page({ head: fullHead.replace('https://example.com/og.png', '/og.png') })
    );

    expect(findings()).toEqual([
      { page: '/', rule: 'open-graph', message: 'og:image must be an absolute URL, got "/og.png"' },
    ]);
  });

  it("reports a page that shares under another page's URL", () => {
    const head = fullHead.replace(
      'rel="canonical" href="https://example.com/"',
      'rel="canonical" href="https://example.com/work/krang/"'
    );
    write(
      'dist/work/krang/index.html',
      page({ title: 'Krang', description: 'A case study.', head })
    );

    expect(findings().map((finding) => finding.message)).toEqual([
      'og:url "https://example.com/" is not the canonical "https://example.com/work/krang/"',
    ]);
  });

  it('reports a link with an empty href and a link with no name', () => {
    write('dist/index.html', page({ body: '<a href=""></a><a href="/x"><svg></svg></a>' }));

    expect(findings().map((finding) => finding.message)).toEqual([
      'a link has an empty href',
      'the link to "/x" has no text or label',
    ]);
  });

  it('accepts a link named by aria-label or by its image', () => {
    const body =
      '<a href="/" aria-label="Home"><svg></svg></a><a href="/x"><img src="/x.png" alt="Krang" /></a>';
    write('dist/index.html', page({ body }));

    expect(findings()).toEqual([]);
  });

  it('reports alt text that is a file name, and a missing alt', () => {
    const body =
      '<img src="/a.png" alt="Krang Desktop after-dashboard-light" /><img src="/b.png" />';
    write('dist/index.html', page({ body }));

    expect(findings().map((finding) => finding.message)).toEqual([
      'alt text reads like a file name: "Krang Desktop after-dashboard-light"',
      'the image "/b.png" has no alt attribute',
    ]);
  });

  it('reports two pages that share a title or a description', () => {
    write('dist/work/krang/index.html', page({ title: 'Work', description: 'All the work.' }));

    expect(rules()).toEqual(['/work/krang/ unique-title', '/work/krang/ unique-description']);
  });

  it('reports a parent path that would return 404', () => {
    rmSync(join(root, 'dist/work/index.html'));

    expect(rules()).toEqual(['/work/ parent-route']);
  });

  it('accepts a parent path that a _redirects file covers', () => {
    rmSync(join(root, 'dist/work/index.html'));
    write('dist/_redirects', '/work/ /#work 301\n');

    expect(findings()).toEqual([]);
  });

  it('holds a noindex page and the 404 page to the page rules only', () => {
    const bare = '<meta name="viewport" content="width=device-width" />';
    write('dist/404.html', page({ title: 'Not found', head: bare }));
    write(
      'dist/draft/index.html',
      page({ title: 'Draft', head: `${bare}<meta name="robots" content="noindex" />` })
    );
    write('dist/draft/../old.html', '<meta http-equiv="refresh" content="0;url=/" />');

    expect(findings()).toEqual([]);
  });

  it('reports a missing robots.txt, sitemap and llms.txt', () => {
    for (const file of ['robots.txt', 'sitemap.xml', 'llms.txt']) rmSync(join(root, 'dist', file));

    expect(rules()).toEqual(['(site) robots', '(site) sitemap', '(site) llms-txt']);
  });

  it('reports a robots.txt that names no sitemap', () => {
    write('dist/robots.txt', 'User-agent: *\nAllow: /\n');

    expect(findings().map((finding) => finding.message)).toEqual(['robots.txt names no sitemap']);
  });
});

describe('review fixes', () => {
  it('counts a redirect page as a served parent path', () => {
    write('dist/work/index.html', '<meta http-equiv="refresh" content="0;url=/#work" />');

    expect(findings()).toEqual([]);
  });

  it('still checks a page that only reloads itself', () => {
    const head = `${fullHead}<meta http-equiv="refresh" content="300" />`;
    write('dist/index.html', page({ head, body: '<a href=""></a>' }));

    expect(findings().map((finding) => finding.rule)).toEqual(['link-name']);
  });

  it('reads meta names in any letter case and every robots tag', () => {
    const bare = '<meta name="VIEWPORT" content="width=device-width" />';
    const robots =
      '<meta name="robots" content="nofollow" /><meta name="ROBOTS" content="noindex" />';
    write('dist/draft.html', page({ title: 'Draft', head: `${bare}${robots}` }));

    expect(findings()).toEqual([]);
  });

  it('accepts aria-labelledby only when it points at text on the page', () => {
    const body =
      '<span id="home">Home</span><a href="/" aria-labelledby="home"></a><a href="/x" aria-labelledby="gone"></a>';
    write('dist/index.html', page({ body }));

    expect(findings().map((finding) => finding.message)).toEqual([
      'the link to "/x" has no text or label',
    ]);
  });

  it('escapes tags and pipes in the table', () => {
    write(
      'dist/a|b.html',
      page({
        title: 'Pipe',
        description: 'A pipe.',
        head: fullHead.replace('<link rel="canonical" href="https://example.com/" />', ''),
      })
    );

    expect(invoke().stdout).toContain(
      '| `/a\\|b` | canonical | missing &lt;link rel="canonical"&gt; |'
    );
  });
});

describe('blockedCrawlers', () => {
  it('keeps a list of agents together across a comment and a blank line', () => {
    const robots = 'User-agent: Googlebot\n# and one more\n\nUser-agent: ExampleBot\nDisallow: /\n';

    expect(blockedCrawlers(robots)).toEqual(['Googlebot']);
  });

  it('combines every group that names the crawler', () => {
    const robots =
      'User-agent: Googlebot\nDisallow: /private/\n\nUser-agent: Googlebot\nDisallow: /\n';

    expect(blockedCrawlers(robots)).toEqual(['Googlebot']);
  });

  it('treats a Sitemap line with no URL as no sitemap', () => {
    write('dist/robots.txt', 'User-agent: *\nAllow: /\nSitemap:\n');

    expect(findings().map((finding) => finding.message)).toEqual(['robots.txt names no sitemap']);
  });

  it('names the AI crawlers that a group shuts out', () => {
    const robots =
      'User-agent: GPTBot\nUser-agent: ClaudeBot\nDisallow: /\n\nUser-agent: *\nAllow: /\n';

    expect(blockedCrawlers(robots)).toEqual(['GPTBot', 'ClaudeBot']);
  });

  it('lets a crawler through when its own group allows it and the wildcard does not', () => {
    const robots = 'User-agent: *\nDisallow: /\n\nUser-agent: Googlebot\nDisallow: /app/\n';

    expect(blockedCrawlers(robots)).not.toContain('Googlebot');
    expect(blockedCrawlers(robots)).toContain('GPTBot');
  });
});

describe('run', () => {
  it('exits 0 and says so when the build is clean', () => {
    expect(invoke()).toEqual({
      code: exitCode.pass,
      stdout: 'site-check: no defects found.\n',
      stderr: '',
    });
  });

  it('exits 1 with a table and writes the findings as JSON', () => {
    rmSync(join(root, 'dist/llms.txt'));

    const result = invoke('--json', 'findings.json');

    expect(result.code).toBe(exitCode.defects);
    expect(result.stdout).toContain('| `(site)` | llms-txt | missing llms.txt |');
    expect(result.stderr).toBe('site-check: 1 defect(s).\n');
    expect(JSON.parse(readFileSync(join(root, 'findings.json'), 'utf8'))).toHaveLength(1);
  });

  it('leaves out a skipped rule', () => {
    rmSync(join(root, 'dist/llms.txt'));

    expect(invoke('--skip', 'llms-txt').code).toBe(exitCode.pass);
  });

  it('exits 2 on an unknown rule or a missing build', () => {
    expect(invoke('--skip', 'nope').code).toBe(exitCode.error);
    expect(invoke('--build-dir', 'missing').code).toBe(exitCode.error);
  });

  it('exits 1 when the build holds no pages', () => {
    mkdirSync(join(root, 'empty'));

    expect(invoke('--build-dir', 'empty')).toMatchObject({ code: exitCode.defects });
  });
});
