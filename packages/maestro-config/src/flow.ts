/** What the checker needs from one Maestro flow file. */
export interface Flow {
  appId: string | null;
  tags: string[];
  header: string[];
  sourceFeatures: string[];
  screenIds: string[];
}

const SOURCE_MARKER = /^Source features?:\s*/i;
const FEATURE_PATH = /\S+\.feature\b/g;
const SCREEN_ID = /\bid:\s*['"]?(screen-[\w-]+)/g;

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
function configLines(text: string): string[] {
  const lines = text.split('\n');
  const end = lines.findIndex((line) => line.trim() === '---');
  return end === -1 ? [] : lines.slice(0, end);
}

function unquote(value: string): string {
  return value.trim().replace(/^(['"])(.*)\1$/, '$2');
}

function readTags(lines: string[]): string[] {
  const start = lines.findIndex((line) => line.startsWith('tags:'));
  if (start === -1) return [];
  const inline = /^tags:\s*\[(.*)\]\s*$/.exec(lines[start] ?? '');
  if (inline) return (inline[1] ?? '').split(',').map(unquote).filter(Boolean);
  const tags: string[] = [];
  for (const line of lines.slice(start + 1)) {
    const item = /^\s+-\s*(.+)$/.exec(line);
    if (!item) break;
    tags.push(unquote(item[1] ?? ''));
  }
  return tags;
}

function readConfig(text: string): { appId: string | null; tags: string[] } {
  const lines = configLines(text);
  const appIdLine = lines.map((line) => /^appId:\s*(\S.*)$/.exec(line)).find(Boolean);
  return { appId: appIdLine?.[1] ? unquote(appIdLine[1]) : null, tags: readTags(lines) };
}

export function parseFlow(text: string): Flow {
  const header = leadingComments(text);
  return {
    ...readConfig(text),
    header,
    sourceFeatures: sourceFeatures(header),
    screenIds: [...text.matchAll(SCREEN_ID)].flatMap((match) => (match[1] ? [match[1]] : [])),
  };
}
