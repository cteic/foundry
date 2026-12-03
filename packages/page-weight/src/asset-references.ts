import { initSync, parse as parseModule } from 'es-module-lexer';
import { parse as parseHtml, type DefaultTreeAdapterTypes } from 'parse5';
import { parse as parseCss } from 'postcss';
import parseValue from 'postcss-value-parser';

export type AssetKind = 'css' | 'js';

export interface AssetReference {
  url: string;
  kind: AssetKind;
}

type Node = DefaultTreeAdapterTypes.Node;
type Element = DefaultTreeAdapterTypes.Element;

function attribute(node: Element, name: string): string | undefined {
  return node.attrs.find((attribute) => attribute.name === name)?.value;
}

function source(node: Element): string {
  return node.childNodes.flatMap((child) => ('value' in child ? [child.value] : [])).join('');
}

function isRelativeImport(id: string): boolean {
  return id.startsWith('./') || id.startsWith('../') || id.startsWith('/');
}

function jsReferences(text: string): AssetReference[] {
  initSync();
  const [imports] = parseModule(text);
  return imports.flatMap(({ d, n }) =>
    d === -1 && n !== undefined && isRelativeImport(n) ? [{ url: n, kind: 'js' }] : []
  );
}

function cssReferences(text: string): AssetReference[] {
  const references: AssetReference[] = [];
  parseCss(text).walkAtRules(/^import$/i, ({ params }) => {
    const first = parseValue(params).nodes.find((node) => node.type !== 'space');
    if (first?.type === 'string') references.push({ url: first.value, kind: 'css' });
    if (first?.type === 'function' && first.value.toLowerCase() === 'url') {
      const url = first.nodes.find((node) => node.type === 'word' || node.type === 'string');
      if (url !== undefined) references.push({ url: url.value, kind: 'css' });
    }
  });
  return references;
}

export function assetReferences(text: string, kind: AssetKind): AssetReference[] {
  return kind === 'css' ? cssReferences(text) : jsReferences(text);
}

const linkKinds = new Map<string, AssetKind>([
  ['stylesheet', 'css'],
  ['modulepreload', 'js'],
]);
const preloadKinds = new Map<string, AssetKind>([
  ['style', 'css'],
  ['script', 'js'],
]);

function linkReference(node: Element): AssetReference[] {
  const url = attribute(node, 'href');
  if (url === undefined) return [];
  const rel = attribute(node, 'rel')?.toLowerCase().split(/\s+/) ?? [];
  const as = attribute(node, 'as')?.toLowerCase() ?? '';
  for (const token of rel) {
    const kind = token === 'preload' ? preloadKinds.get(as) : linkKinds.get(token);
    if (kind !== undefined) return [{ url, kind }];
  }
  return [];
}

function elementReferences(node: Element): AssetReference[] {
  if (node.tagName === 'link') return linkReference(node);
  if (node.tagName === 'style') return cssReferences(source(node));
  if (node.tagName !== 'script') return [];
  const src = attribute(node, 'src');
  if (src !== undefined) return [{ url: src, kind: 'js' }];
  return attribute(node, 'type')?.toLowerCase() === 'module' ? jsReferences(source(node)) : [];
}

function elements(node: Node): Element[] {
  const current = 'tagName' in node ? [node] : [];
  return 'childNodes' in node ? [...current, ...node.childNodes.flatMap(elements)] : current;
}

export function htmlReferences(text: string): {
  base: string | undefined;
  assets: AssetReference[];
} {
  const nodes = elements(parseHtml(text));
  const bases = nodes.filter((node) => node.tagName === 'base');
  return {
    base: bases.map((node) => attribute(node, 'href')).find((href) => href !== undefined),
    assets: nodes.flatMap(elementReferences),
  };
}
