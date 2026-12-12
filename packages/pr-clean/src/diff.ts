export interface AddedLine {
  path: string;
  line: number;
  text: string;
}

const hunkHeader = /^@@ -\d+(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/;

const escapes: Record<string, number> = {
  a: 7,
  b: 8,
  t: 9,
  n: 10,
  v: 11,
  f: 12,
  r: 13,
  '"': 34,
  '\\': 92,
};

// Decodes a path git quoted in C style: \t, \", \\ and octal bytes such as
// \303\251. The bytes are UTF-8, so octal runs decode to one character.
export function unquote(path: string): string {
  if (!path.startsWith('"') || !path.endsWith('"')) {
    return path;
  }
  const inner = path.slice(1, -1);
  const bytes: number[] = [];
  let index = 0;
  while (index < inner.length) {
    const octal = /^\\([0-7]{3})/.exec(inner.slice(index));
    const escaped = inner.charAt(index) === '\\' ? escapes[inner.charAt(index + 1)] : undefined;
    if (octal?.[1] !== undefined) {
      bytes.push(Number.parseInt(octal[1], 8));
      index += 4;
    } else if (escaped !== undefined) {
      bytes.push(escaped);
      index += 2;
    } else {
      const char = String.fromCodePoint(inner.codePointAt(index) ?? 0);
      bytes.push(...Buffer.from(char, 'utf8'));
      index += char.length;
    }
  }
  return Buffer.from(bytes).toString('utf8');
}

function newPath(header: string): string | undefined {
  const target = header.slice('+++ '.length).replace(/\t$/, '');
  if (target === '/dev/null') {
    return undefined;
  }
  const path = unquote(target);
  return path.startsWith('b/') ? path.slice(2) : path;
}

export function parseAddedLines(diff: string): AddedLine[] {
  const added: AddedLine[] = [];
  let path: string | undefined;
  let line = 0;
  let removedLeft = 0;
  let addedLeft = 0;
  for (const text of diff.split('\n')) {
    if (removedLeft > 0 && text.startsWith('-')) {
      removedLeft -= 1;
    } else if (addedLeft > 0 && text.startsWith('+')) {
      if (path !== undefined) {
        added.push({ path, line, text: text.slice(1) });
      }
      line += 1;
      addedLeft -= 1;
    } else if (text.startsWith('\\')) {
      continue;
    } else if (text.startsWith('+++ ')) {
      path = newPath(text);
    } else {
      const hunk = hunkHeader.exec(text);
      if (hunk !== null) {
        removedLeft = Number(hunk[1] ?? '1');
        line = Number(hunk[2]);
        addedLeft = Number(hunk[3] ?? '1');
      }
    }
  }
  return added;
}
