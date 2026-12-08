/**
 * Plain-text helpers for Met Éireann's CAP (Common Alerting Protocol) XML,
 * without DOMParser, so they run in Workers, Node and React Native.
 */

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
    if (code.startsWith('#x') || code.startsWith('#X')) {
      return String.fromCodePoint(Number.parseInt(code.slice(2), 16));
    }
    if (code.startsWith('#')) return String.fromCodePoint(Number(code.slice(1)));
    return ENTITIES[code.toLowerCase()] ?? match;
  });
}

/** CAP text is XML-escaped HTML: decode it, then keep the words without the tags. */
export function plainText(escapedHtml: string): string {
  const html = decodeEntities(escapedHtml);
  const text = html.replace(/<\/p>\s*<p[^>]*>/gi, '\n').replace(/<[^>]+>/g, '');
  return decodeEntities(text).trim();
}

/** The trimmed text of every `<name>` element, in order. */
export function tags(xml: string, name: string): string[] {
  const pattern = new RegExp(`<${name}>([\\s\\S]*?)</${name}>`, 'g');
  return [...xml.matchAll(pattern)].map(([, text = '']) => text.trim());
}

/** The first `<info>` block, or the whole alert when it has none. Later blocks repeat it in other languages. */
export function firstInfo(xml: string): string {
  return /<info>[\s\S]*?<\/info>/.exec(xml)?.[0] ?? xml;
}

/** The trimmed text of the first `<name>` element, or undefined when there is none. */
export function tag(xml: string, name: string): string | undefined {
  const match = new RegExp(`<${name}>([\\s\\S]*?)</${name}>`).exec(xml);
  return match?.[1]?.trim();
}
