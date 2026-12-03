import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { gzipSync } from 'node:zlib';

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

const ASSET_PATTERN = /<(?:script[^>]+src|link[^>]+href)="(\/[^"]+\.(?:js|css))"/g;

function gzipSize(file: string): number {
  return gzipSync(readFileSync(file)).byteLength;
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
    .replace(/index\.html$/, '')
    .replace(/\.html$/, '');
  return path === '' ? '/' : path;
}

/** Gzipped size of a page and the same-origin scripts and stylesheets it links. */
export function pageSize(buildDir: string, file: string): number {
  const html = readFileSync(file, 'utf8');
  const assets = new Set([...html.matchAll(ASSET_PATTERN)].map((match) => match[1] ?? ''));
  let size = gzipSize(file);
  for (const asset of assets) {
    const assetFile = join(buildDir, asset);
    if (asset !== '' && existsSync(assetFile)) {
      size += gzipSize(assetFile);
    }
  }
  return size;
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
