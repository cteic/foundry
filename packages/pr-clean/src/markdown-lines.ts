// Finds the lines of a Markdown file that can hold prose. Frontmatter, fenced
// code, literal HTML blocks and HTML comments are hidden.

// Any indentation, so a fence inside a list item counts too, as does a fence
// that opens on the list marker's own line.
const fenceOpen = /^\s*(?:(?:[-*+]|\d+[.)])\s+)?(`{3,}|~{3,})/;
const literalOpen = /^ {0,3}<(pre|script|style|textarea)(?=[\s>]|$)/i;

interface Scan {
  // The opening fence, such as "````", while inside a fenced block.
  fence: string | undefined;
  // The closing tag, such as "</pre>", while inside a literal HTML block.
  literalEnd: string | undefined;
  isInComment: boolean;
  isInFrontmatter: boolean;
}

function closesFence(raw: string, open: string): boolean {
  const match = /^\s*(`+|~+)\s*$/.exec(raw);
  const marker = match?.[1];
  return marker !== undefined && marker.startsWith(open.charAt(0)) && marker.length >= open.length;
}

// The first "<!--" that is not inside an inline code span, or -1.
function commentStart(text: string): number {
  const spans = [...text.matchAll(/`+[^`]*`+/g)].map((match) => ({
    from: match.index,
    to: match.index + match[0].length,
  }));
  let index = text.indexOf('<!--');
  while (index !== -1 && spans.some((span) => index >= span.from && index < span.to)) {
    index = text.indexOf('<!--', index + 1);
  }
  return index;
}

// Removes HTML comments from one line and carries an open comment on to the
// next line, so prose before or after a comment is kept.
function stripComments(raw: string, scan: Scan): string {
  let rest = raw;
  let kept = '';
  while (rest !== '') {
    if (scan.isInComment) {
      const end = rest.indexOf('-->');
      scan.isInComment = end === -1;
      rest = end === -1 ? '' : rest.slice(end + 3);
    } else {
      const start = commentStart(rest);
      kept += start === -1 ? rest : `${rest.slice(0, start)} `;
      scan.isInComment = start !== -1;
      rest = start === -1 ? '' : rest.slice(start + 4);
    }
  }
  return kept;
}

// Inside a block that holds no prose, hides the line and watches for the end.
// Returns false when the line is not inside such a block.
function continueBlock(raw: string, index: number, scan: Scan): boolean {
  if (scan.isInFrontmatter) {
    scan.isInFrontmatter = index === 0 || raw.trim() !== '---';
    return true;
  }
  if (scan.fence !== undefined) {
    scan.fence = closesFence(raw, scan.fence) ? undefined : scan.fence;
    return true;
  }
  if (scan.literalEnd !== undefined) {
    scan.literalEnd = raw.toLowerCase().includes(scan.literalEnd) ? undefined : scan.literalEnd;
    return true;
  }
  return false;
}

// Opens a fenced code block or a literal HTML block (pre, script, style,
// textarea). Returns true for the opening line, which is hidden too.
function openBlock(raw: string, scan: Scan): boolean {
  const fence = fenceOpen.exec(raw)?.[1];
  if (fence !== undefined) {
    scan.fence = fence;
    return true;
  }
  const tag = literalOpen.exec(raw)?.[1];
  if (tag === undefined) {
    return false;
  }
  const end = `</${tag.toLowerCase()}>`;
  scan.literalEnd = raw.toLowerCase().includes(end) ? undefined : end;
  return true;
}

// The text of each line with comments removed, or undefined for a line inside
// a block that holds no prose.
export function visibleLines(lines: readonly string[]): (string | undefined)[] {
  const scan: Scan = {
    fence: undefined,
    literalEnd: undefined,
    isInComment: false,
    isInFrontmatter: lines[0]?.trim() === '---',
  };
  return lines.map((raw, index) => {
    if (!scan.isInComment && (continueBlock(raw, index, scan) || openBlock(raw, scan))) {
      return undefined;
    }
    return stripComments(raw, scan);
  });
}
