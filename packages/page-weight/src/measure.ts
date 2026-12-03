import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { gzipSync } from 'node:zlib';

import { assetReferences, htmlReferences, type AssetReference } from './asset-references.ts';

export interface PageMeasurement {
  /** The page's URL path, such as `/` or `/work/krang/`. */
  name: string;
  /** Gzipped bytes of the HTML plus every same-origin script and stylesheet it references. */
  size: number;
  budget: number;
  status: 'PASS' | 'FAIL';
}

export interface MeasureOptions {
  /** Bytes allowed per page. */
  budget: number;
  /** File names to skip, such as search engine verification files. */
  ignore: readonly RegExp[];
}

/** Search engine verification files are not pages a visitor loads. */
export const defaultIgnore: readonly RegExp[] = [/^google[0-9a-f]+\.html$/];

export const defaultBudget = 16 * 1024;

const buildOrigin = 'https://page-weight.invalid';

function inside(root: string, target: string): boolean {
  const path = relative(root, target);
  return path !== '..' && !path.startsWith(`..${sep}`) && !isAbsolute(path);
}

export function findPages(buildDir: string, ignore: readonly RegExp[]): string[] {
  return readdirSync(buildDir, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.html'))
    .filter((entry) => !ignore.some((pattern) => pattern.test(entry.name)))
    .map((entry) => join(entry.parentPath, entry.name))
    .sort();
}

export function pageName(buildDir: string, file: string): string {
  const path = `/${relative(buildDir, file)}`
    .replaceAll('\\', '/')
    .replace(/\/index\.html$/, '/')
    .replace(/\.html$/, '');
  return path;
}

interface AssetContext {
  root: string;
  seen: Set<string>;
}

function parseUrl(ref: string, base: URL): URL | undefined {
  return URL.canParse(ref, base.href) ? new URL(ref, base) : undefined;
}

function decodePath(pathname: string): string | undefined {
  try {
    return decodeURIComponent(pathname);
  } catch {
    return undefined;
  }
}

function resolveAsset(root: string, url: URL): string | undefined {
  if (url.origin !== buildOrigin) return undefined;
  const pathname = decodePath(url.pathname);
  if (pathname === undefined) return undefined;
  const candidate = resolve(root, `.${pathname}`);
  if (!inside(root, candidate) || !existsSync(candidate)) return undefined;
  const file = realpathSync(candidate);
  return inside(root, file) ? file : undefined;
}

function assetSize(context: AssetContext, ref: AssetReference, base: URL): number {
  const url = parseUrl(ref.url, base);
  if (url === undefined) return 0;
  const file = resolveAsset(context.root, url);
  if (file === undefined || context.seen.has(file)) return 0;
  context.seen.add(file);
  const content = readFileSync(file);
  return (
    gzipSync(content).byteLength +
    assetReferences(content.toString('utf8'), ref.kind).reduce(
      (size, child) => size + assetSize(context, child, url),
      0
    )
  );
}

/** Gzipped size of the page and its same-origin scripts and stylesheets, including static imports. */
export function pageSize(buildDir: string, file: string): number {
  const html = readFileSync(file);
  const { base, assets } = htmlReferences(html.toString('utf8'));
  const pageUrl = new URL(pageName(buildDir, file), buildOrigin);
  const baseUrl = base === undefined ? pageUrl : (parseUrl(base, pageUrl) ?? pageUrl);
  const context: AssetContext = { root: realpathSync(buildDir), seen: new Set<string>() };
  return (
    gzipSync(html).byteLength +
    assets.reduce((size, asset) => size + assetSize(context, asset, baseUrl), 0)
  );
}

export function measure(buildDir: string, options: MeasureOptions): PageMeasurement[] {
  return findPages(buildDir, options.ignore).map((file) => {
    const size = pageSize(buildDir, file);
    return {
      name: pageName(buildDir, file),
      size,
      budget: options.budget,
      status: size <= options.budget ? 'PASS' : 'FAIL',
    };
  });
}
