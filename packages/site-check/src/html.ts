import { html, parse, type DefaultTreeAdapterTypes } from 'parse5';

export type Element = DefaultTreeAdapterTypes.Element;
type Node = DefaultTreeAdapterTypes.Node;

export function attribute(node: Element, name: string): string | undefined {
  return node.attrs.find((candidate) => candidate.name === name)?.value;
}

/** True when the attribute is present and holds more than white space. */
export function hasValue(node: Element, name: string): boolean {
  return (attribute(node, name) ?? '').trim() !== '';
}

export function descendants(node: Node): Element[] {
  const current = 'tagName' in node ? [node] : [];
  return 'childNodes' in node ? [...current, ...node.childNodes.flatMap(descendants)] : current;
}

export function text(node: Node): string {
  if ('value' in node) return node.value;
  return 'childNodes' in node ? node.childNodes.map(text).join('') : '';
}

/** Every element of the page, in document order. */
export function parsePage(html: string): Element[] {
  return descendants(parse(html));
}

/** HTML elements with this tag. Leaves out SVG elements of the same name, such as `title`. */
export function byTag(nodes: readonly Element[], tag: string): Element[] {
  return nodes.filter((node) => node.tagName === tag && node.namespaceURI === html.NS.HTML);
}

/** The content of `<meta name="...">` or `<meta property="...">`. */
export function meta(nodes: readonly Element[], key: string): string | undefined {
  return byTag(nodes, 'meta')
    .filter(
      (node) =>
        attribute(node, 'name')?.toLowerCase() === key || attribute(node, 'property') === key
    )
    .map((node) => attribute(node, 'content')?.trim())
    .find((content) => content !== undefined && content !== '');
}

/** The content of every `<meta name="...">` with this name. Names match in any letter case. */
export function metaAll(nodes: readonly Element[], name: string): string[] {
  return byTag(nodes, 'meta')
    .filter((node) => attribute(node, 'name')?.toLowerCase() === name)
    .map((node) => attribute(node, 'content') ?? '');
}

export function relTokens(node: Element): string[] {
  return attribute(node, 'rel')?.toLowerCase().split(/\s+/) ?? [];
}

export function isAbsoluteUrl(url: string | undefined): boolean {
  return url !== undefined && URL.canParse(url) && /^https?:$/.test(new URL(url).protocol);
}
