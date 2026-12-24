import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

import { meta, parsePage, type Element } from './html.ts';
import {
  everyPageRules,
  indexedPageRules,
  isNoindex,
  isRedirect,
  pageTitle,
  type PageRule,
} from './page-rules.ts';
import { blockedCrawlers, sitemapUrls } from './robots.ts';

export interface Finding {
  /** The page's URL path, such as `/work/krang/`, or `(site)` for a rule about the whole build. */
  page: string;
  rule: string;
  message: string;
}

export interface CheckOptions {
  /** File names to skip, such as search engine verification files. */
  ignore: readonly RegExp[];
  /** Rule names to leave out. */
  skip: ReadonlySet<string>;
}

interface Page {
  name: string;
  nodes: Element[];
  isIndexed: boolean;
  /** A redirect page serves its path but is held to no page rule. */
  isRedirect: boolean;
}

/** Search engine verification files are not pages a visitor loads. */
export const defaultIgnore: readonly RegExp[] = [/^google[0-9a-f]+\.html$/];

const siteRules = [
  'unique-title',
  'unique-description',
  'parent-route',
  'robots',
  'sitemap',
  'llms-txt',
];

export const ruleNames: readonly string[] = [
  ...Object.keys(everyPageRules),
  ...Object.keys(indexedPageRules),
  ...siteRules,
];

const site = '(site)';

export function pageName(buildDir: string, file: string): string {
  return `/${relative(buildDir, file)}`
    .replaceAll('\\', '/')
    .replace(/\/index\.html$/, '/')
    .replace(/\.html$/, '');
}

function loadPages(buildDir: string, ignore: readonly RegExp[]): Page[] {
  return readdirSync(buildDir, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.html'))
    .filter((entry) => !ignore.some((pattern) => pattern.test(entry.name)))
    .map((entry) => join(entry.parentPath, entry.name))
    .sort()
    .map((file) => {
      const name = pageName(buildDir, file);
      const nodes = parsePage(readFileSync(file, 'utf8'));
      const isRedirectPage = isRedirect(nodes);
      return {
        name,
        nodes,
        isIndexed: !isRedirectPage && name !== '/404' && !isNoindex(nodes),
        isRedirect: isRedirectPage,
      };
    });
}

function applyRules(page: Page, rules: Readonly<Record<string, PageRule>>): Finding[] {
  return Object.entries(rules).flatMap(([rule, find]) =>
    find(page.nodes).map((message) => ({ page: page.name, rule, message }))
  );
}

function pageFindings(page: Page): Finding[] {
  return [
    ...applyRules(page, everyPageRules),
    ...(page.isIndexed ? applyRules(page, indexedPageRules) : []),
  ];
}

interface Unique {
  rule: string;
  label: string;
  read: (page: Page) => string | undefined;
}

const uniques: readonly Unique[] = [
  { rule: 'unique-title', label: '<title>', read: (page) => pageTitle(page.nodes) },
  {
    rule: 'unique-description',
    label: 'description',
    read: (page) => meta(page.nodes, 'description'),
  },
];

function duplicateFindings(pages: readonly Page[], unique: Unique): Finding[] {
  const first = new Map<string, string>();
  return pages.flatMap((page) => {
    const value = unique.read(page);
    if (value === undefined || value === '') return [];
    const owner = first.get(value);
    if (owner === undefined) {
      first.set(value, page.name);
      return [];
    }
    return [{ page: page.name, rule: unique.rule, message: `same ${unique.label} as ${owner}` }];
  });
}

function parents(name: string): string[] {
  const segments = name.split('/').filter((segment) => segment !== '');
  return segments.slice(0, -1).map((_, index) => `/${segments.slice(0, index + 1).join('/')}`);
}

function redirectSources(buildDir: string): Set<string> {
  const file = join(buildDir, '_redirects');
  if (!existsSync(file)) return new Set();
  const sources = readFileSync(file, 'utf8')
    .split(/\r?\n/)
    .map((line) => line.trim().split(/\s+/)[0] ?? '')
    .filter((source) => source.startsWith('/'));
  return new Set(sources.map((source) => source.replace(/\/$/, '')));
}

function parentRouteFindings(buildDir: string, pages: readonly Page[]): Finding[] {
  const served = new Set([
    ...pages.map((page) => page.name.replace(/\/$/, '')),
    ...redirectSources(buildDir),
  ]);
  const missing = new Set(
    pages.flatMap((page) => parents(page.name)).filter((parent) => !served.has(parent))
  );
  return [...missing].sort().map((parent) => ({
    page: `${parent}/`,
    rule: 'parent-route',
    message: 'pages sit under this path but it has no page and no redirect, so it returns 404',
  }));
}

function robotsFindings(buildDir: string): Finding[] {
  const file = join(buildDir, 'robots.txt');
  if (!existsSync(file)) return [{ page: site, rule: 'robots', message: 'missing robots.txt' }];
  const robots = readFileSync(file, 'utf8');
  const blocked = blockedCrawlers(robots);
  return [
    ...(blocked.length === 0
      ? []
      : [{ page: site, rule: 'robots', message: `robots.txt blocks ${blocked.join(', ')}` }]),
    ...(sitemapUrls(robots).length === 0
      ? [{ page: site, rule: 'robots', message: 'robots.txt names no sitemap' }]
      : []),
  ];
}

function sitemapFindings(buildDir: string): Finding[] {
  const hasSitemap = readdirSync(buildDir).some((name) => /^sitemap.*\.xml$/.test(name));
  return hasSitemap
    ? []
    : [{ page: site, rule: 'sitemap', message: 'no sitemap XML file in the build' }];
}

function llmsFindings(buildDir: string): Finding[] {
  const file = join(buildDir, 'llms.txt');
  if (!existsSync(file)) return [{ page: site, rule: 'llms-txt', message: 'missing llms.txt' }];
  const firstLine = readFileSync(file, 'utf8').trimStart().split(/\r?\n/)[0] ?? '';
  return firstLine.startsWith('# ')
    ? []
    : [{ page: site, rule: 'llms-txt', message: 'llms.txt must open with a "# Name" heading' }];
}

/** Every defect in the build, pages first in path order, then rules about the whole site. */
export function check(buildDir: string, options: CheckOptions): Finding[] {
  const served = loadPages(buildDir, options.ignore);
  const pages = served.filter((page) => !page.isRedirect);
  const indexed = pages.filter((page) => page.isIndexed);
  const findings = [
    ...pages.flatMap(pageFindings),
    ...uniques.flatMap((unique) => duplicateFindings(indexed, unique)),
    ...parentRouteFindings(buildDir, served),
    ...robotsFindings(buildDir),
    ...sitemapFindings(buildDir),
    ...llmsFindings(buildDir),
  ];
  return findings.filter((finding) => !options.skip.has(finding.rule));
}

export function countPages(buildDir: string, ignore: readonly RegExp[]): number {
  return loadPages(buildDir, ignore).filter((page) => !page.isRedirect).length;
}
