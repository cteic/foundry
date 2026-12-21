import {
  attribute,
  byTag,
  descendants,
  hasValue,
  isAbsoluteUrl,
  meta,
  metaAll,
  relTokens,
  text,
  type Element,
} from './html.ts';

/** Returns one message per defect. An empty list means the page passes. */
export type PageRule = (nodes: readonly Element[]) => string[];

function requireOne(nodes: readonly Element[], tag: string): string[] {
  const count = byTag(nodes, tag).length;
  return count === 1 ? [] : [`expected one <${tag}>, found ${String(count)}`];
}

function requireMeta(nodes: readonly Element[], key: string): string[] {
  return meta(nodes, key) === undefined ? [`missing ${key}`] : [];
}

function requireAbsolute(label: string, url: string | undefined): string[] {
  if (url === undefined) return [`missing ${label}`];
  return isAbsoluteUrl(url) ? [] : [`${label} must be an absolute URL, got "${url}"`];
}

function canonical(nodes: readonly Element[]): string | undefined {
  const link = byTag(nodes, 'link').find((node) => relTokens(node).includes('canonical'));
  return link === undefined ? undefined : attribute(link, 'href');
}

function jsonLd(nodes: readonly Element[]): string[] {
  const blocks = byTag(nodes, 'script').filter(
    (node) => attribute(node, 'type')?.toLowerCase() === 'application/ld+json'
  );
  if (blocks.length === 0) return ['missing JSON-LD structured data'];
  return blocks.flatMap((block) => {
    try {
      JSON.parse(text(block));
      return [];
    } catch {
      return ['a JSON-LD block is not valid JSON'];
    }
  });
}

function hasNamedImage(link: Element): boolean {
  return descendants(link).some(
    (node) => (node.tagName === 'img' && hasValue(node, 'alt')) || hasValue(node, 'aria-label')
  );
}

/** True when `aria-labelledby` points at an element on the page that holds text. */
function hasLabelElement(link: Element, nodes: readonly Element[]): boolean {
  const ids = (attribute(link, 'aria-labelledby') ?? '').split(/\s+/).filter((id) => id !== '');
  return nodes.some(
    (node) => ids.includes(attribute(node, 'id') ?? '') && text(node).trim() !== ''
  );
}

function hasName(link: Element, nodes: readonly Element[]): boolean {
  return (
    text(link).trim() !== '' ||
    hasValue(link, 'aria-label') ||
    hasLabelElement(link, nodes) ||
    hasValue(link, 'title') ||
    hasNamedImage(link)
  );
}

function linkName(nodes: readonly Element[]): string[] {
  return byTag(nodes, 'a').flatMap((link) => {
    const href = attribute(link, 'href');
    if (href === undefined) return [];
    if (href.trim() === '') return ['a link has an empty href'];
    return hasName(link, nodes) ? [] : [`the link to "${href}" has no text or label`];
  });
}

const imageFile = /\.(?:avif|gif|jpe?g|png|svg|webp)\b/i;
/** A token such as `after-dashboard-light`: a file name, not a description. */
const slug = /(?:^|\s)[a-z0-9]+(?:-[a-z0-9]+){2,}(?:\s|$)/;

function imageAlt(nodes: readonly Element[]): string[] {
  return byTag(nodes, 'img').flatMap((image) => {
    const alt = attribute(image, 'alt');
    const source = attribute(image, 'src') ?? 'unknown';
    if (alt === undefined) return [`the image "${source}" has no alt attribute`];
    return imageFile.test(alt) || slug.test(alt)
      ? [`alt text reads like a file name: "${alt}"`]
      : [];
  });
}

function shareUrl(nodes: readonly Element[]): string[] {
  const url = meta(nodes, 'og:url');
  const page = canonical(nodes);
  if (url === undefined || page === undefined || url === page) return [];
  return [`og:url "${url}" is not the canonical "${page}"`];
}

function openGraph(nodes: readonly Element[]): string[] {
  return [
    ...shareUrl(nodes),
    ...['og:title', 'og:description', 'og:type'].flatMap((key) => requireMeta(nodes, key)),
    ...requireAbsolute('og:url', meta(nodes, 'og:url')),
    ...requireAbsolute('og:image', meta(nodes, 'og:image')),
  ];
}

function language(nodes: readonly Element[]): string[] {
  return byTag(nodes, 'html').some((node) => hasValue(node, 'lang'))
    ? []
    : ['<html> has no lang attribute'];
}

function title(nodes: readonly Element[]): string[] {
  return pageTitle(nodes) === '' ? ['missing <title>'] : [];
}

function icon(nodes: readonly Element[]): string[] {
  return byTag(nodes, 'link').some((node) => relTokens(node).includes('icon'))
    ? []
    : ['missing <link rel="icon">'];
}

export function pageTitle(nodes: readonly Element[]): string {
  return byTag(nodes, 'title').map(text).join('').trim();
}

/** A page that only sends the visitor to another URL. A refresh with no URL reloads the same page. */
export function isRedirect(nodes: readonly Element[]): boolean {
  return byTag(nodes, 'meta').some(
    (node) =>
      attribute(node, 'http-equiv')?.toLowerCase() === 'refresh' &&
      /;\s*url\s*=\s*\S/i.test(attribute(node, 'content') ?? '')
  );
}

/** A page that asks search engines to leave it out, in any of its robots tags. */
export function isNoindex(nodes: readonly Element[]): boolean {
  return metaAll(nodes, 'robots').some((content) => /noindex/i.test(content));
}

/** Rules for every page, whether a search engine indexes it or not. */
export const everyPageRules: Readonly<Record<string, PageRule>> = {
  lang: language,
  title,
  viewport: (nodes) => requireMeta(nodes, 'viewport'),
  h1: (nodes) => requireOne(nodes, 'h1'),
  main: (nodes) => requireOne(nodes, 'main'),
  'link-name': linkName,
  'image-alt': imageAlt,
};

/** Rules for a page that a search engine or an AI crawler should find. */
export const indexedPageRules: Readonly<Record<string, PageRule>> = {
  description: (nodes) => requireMeta(nodes, 'description'),
  canonical: (nodes) => requireAbsolute('<link rel="canonical">', canonical(nodes)),
  'open-graph': openGraph,
  'twitter-card': (nodes) => requireMeta(nodes, 'twitter:card'),
  icon,
  'json-ld': jsonLd,
};
