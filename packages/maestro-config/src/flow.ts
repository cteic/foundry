/** What the checker needs from one Maestro flow file. */
export interface Flow {
  appId: string | null;
  tags: string[];
  header: string[];
  sourceFeatures: string[];
  /** Screen testIDs the flow asserts are visible. */
  screenIds: string[];
}

const SOURCE_MARKER = /^Source features?:\s*/i;
const FEATURE_PATH = /\S+\.feature\b/g;
const SCREEN_ID = /^['"]?(screen-[\w-]+)/;
const MAPPING_LINE = /^(\s*)((?:-\s+)*)([\w-]+):\s*(.*)$/;
// A quoted value is matched first, so a "#" inside it is never a comment.
const QUOTED_OR_COMMENT = /((?<=^|[\s[{,])(?:"(?:\\.|[^"\\])*"|'(?:[^']|'')*'))|(?:^|\s+)#.*$/g;

function withoutComments(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(QUOTED_OR_COMMENT, (_match, quoted?: string) => quoted ?? ''));
}

function leadingComments(text: string): string[] {
  const header: string[] = [];
  for (const line of text.split('\n')) {
    if (!line.startsWith('#')) break;
    header.push(line.replace(/^#\s?/, ''));
  }
  return header;
}

// "Source feature:" starts the list. Indented lines after it continue it,
// and a blank comment line ends it.
function sourceFeatures(header: string[]): string[] {
  const found: string[] = [];
  let isInList = false;
  for (const line of header) {
    if (SOURCE_MARKER.test(line)) {
      isInList = true;
    } else if (line.trim() === '' || !/^\s/.test(line)) {
      isInList = false;
    }
    if (isInList) found.push(...(line.match(FEATURE_PATH) ?? []));
  }
  return found;
}

// The config section is everything before the first "---" line. Only two
// top-level keys matter here, so a line reader does the job without a YAML
// dependency, and the checker runs from source with nothing to install.
function configLines(lines: string[]): string[] {
  const end = lines.findIndex((line) => line.trim() === '---');
  return end === -1 ? [] : lines.slice(0, end);
}

function unquote(value: string): string {
  const text = value.trim();
  const single = /^'(.*)'$/.exec(text)?.[1];
  // YAML writes an apostrophe inside single quotes as two.
  if (single !== undefined) return single.replaceAll("''", "'");
  return text.replace(/^"(.*)"$/, '$1');
}

function readTags(lines: string[]): string[] {
  const start = lines.findIndex((line) => line.startsWith('tags:'));
  if (start === -1) return [];
  const inline = /^tags:\s*\[(.*)\]\s*$/.exec(lines[start] ?? '');
  if (inline) return (inline[1] ?? '').split(',').map(unquote).filter(Boolean);
  const tags: string[] = [];
  for (const line of lines.slice(start + 1).filter((text) => text.trim() !== '')) {
    const item = /^\s*-\s+(.+)$/.exec(line);
    if (!item) break;
    tags.push(unquote(item[1] ?? ''));
  }
  return tags;
}

function readConfig(flowLines: string[]): { appId: string | null; tags: string[] } {
  const lines = configLines(flowLines);
  const appIdLine = lines.map((line) => /^appId:\s*(\S.*)$/.exec(line)).find(Boolean);
  return { appId: appIdLine?.[1] ? unquote(appIdLine[1]) : null, tags: readTags(lines) };
}

interface OpenKey {
  column: number;
  key: string;
}

// The ID a line asserts is visible, given the keys it sits under. Only
// assertVisible and the "visible" condition of extendedWaitUntil fail a flow
// when the element is missing. A tapOn or a "when" condition asserts nothing.
function assertedId(keys: string[], value: string): string | undefined {
  const path = keys.join('.');
  if (/(?:^|\.)(?:assertVisible|extendedWaitUntil\.visible)\.id$/.test(path)) return value;
  if (/(?:^|\.)(?:assertVisible|extendedWaitUntil\.visible)$/.test(path)) {
    return /^\{(?:[^{}]*,)?\s*id:\s*([^,}]+)/.exec(value)?.[1];
  }
  if (keys.at(-1) === 'extendedWaitUntil') {
    return /^\{(?:.*,)?\s*visible:\s*\{(?:[^{}]*,)?\s*id:\s*([^,}]+)/.exec(value)?.[1];
  }
  return undefined;
}

function assertedScreenIds(lines: string[]): string[] {
  const found: string[] = [];
  let open: OpenKey[] = [];
  for (const line of lines) {
    const [, indent = '', dashes = '', key, value = ''] = MAPPING_LINE.exec(line) ?? [];
    if (key === undefined) continue;
    // A list item closes every key at or right of its dash.
    open = open.filter((parent) => parent.column < indent.length);
    open.push({ column: indent.length + dashes.length, key });
    const id = assertedId(
      open.map((parent) => parent.key),
      value
    );
    const screen = SCREEN_ID.exec(id ?? '')?.[1];
    if (screen !== undefined) found.push(screen);
  }
  return found;
}

export function parseFlow(text: string): Flow {
  const header = leadingComments(text);
  const lines = withoutComments(text);
  return {
    ...readConfig(lines),
    header,
    sourceFeatures: sourceFeatures(header),
    screenIds: assertedScreenIds(lines),
  };
}
