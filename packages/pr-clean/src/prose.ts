import {
  allowMarker,
  fillerWords,
  hedgePhrases,
  softTellBudgetPer1k,
  softTellMinWords,
  softTells,
} from './patterns.ts';

export interface Sentence {
  // The 1-based line each character of text came from, so a hit maps to its line.
  lineOf: number[];
  text: string;
}

export interface ProseHit {
  check: 'filler' | 'hedge' | 'long-sentence' | 'tells';
  line: number;
  message: string;
  excerpt: string;
  // The whole sentence, cleaned of Markdown, with its first and last lines.
  // Absent on the tells check, which measures the changed text as a whole.
  sentence?: { text: string; line: number; lastLine: number };
}

export interface ProseOptions {
  maxSentenceWords: number;
}

interface Piece {
  line: number;
  text: string;
}

const fenceOpen = /^ {0,3}(`{3,}|~{3,})/;
const literalOpen = /^ {0,3}<(pre|script|style|textarea)(?=[\s>]|$)/i;
const listItem = /^\s*(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?/;
const heading = /^\s{0,3}#{1,6}\s+/;
const indented = /^(?:\t| {4,})/;
// Lines that hold no sentences of the author's own: quoted evidence, table rows,
// HTML blocks and link definitions.
const skippedLine = /^(?:\s*>|\s*\||\s*<|\s*\[[^\]]+\]:\s)/;
const abbreviations = /\b(?:e\.g|i\.e|etc|vs|cf|approx|no|Mr|Ms|Dr|St)\.$/i;
const sentenceEnd = /[.!?]+["')\]]*(?=\s|$)/g;

function clean(text: string): string {
  return text
    .replace(/`+[^`]*`+/g, '')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]*)\]\[[^\]]*\]/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\bhttps?:\/\/\S+/g, 'link')
    .replace(/(\*\*|__|\*|~~)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

interface Scan {
  // The opening fence, such as "````", while inside a fenced block.
  fence: string | undefined;
  // The closing tag, such as "</pre>", while inside a literal HTML block.
  literalEnd: string | undefined;
  isInComment: boolean;
  isInFrontmatter: boolean;
}

function closesFence(raw: string, open: string): boolean {
  const match = /^ {0,3}(`+|~+)\s*$/.exec(raw);
  const marker = match?.[1];
  return marker !== undefined && marker.startsWith(open.charAt(0)) && marker.length >= open.length;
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
      const start = rest.indexOf('<!--');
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
function visibleLines(lines: readonly string[]): (string | undefined)[] {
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

type LineKind = 'break' | 'heading' | 'item' | 'text';

interface Layout {
  isInList: boolean;
  isInParagraph: boolean;
}

// An indented line continues a list item or a paragraph. Anywhere else it is
// indented code.
function kindOf(raw: string, visible: string | undefined, layout: Layout): LineKind {
  if (visible === undefined || visible.trim() === '' || raw.includes(allowMarker)) {
    return 'break';
  }
  if (indented.test(visible)) {
    return layout.isInList || layout.isInParagraph ? 'text' : 'break';
  }
  if (skippedLine.test(visible)) {
    return 'break';
  }
  if (heading.test(visible)) {
    return 'heading';
  }
  return listItem.test(visible) ? 'item' : 'text';
}

function nextLayout(kind: LineKind, visible: string, layout: Layout): Layout {
  const isBlank = visible.trim() === '';
  if (kind === 'item') {
    return { isInList: true, isInParagraph: true };
  }
  if (kind === 'heading') {
    return { isInList: false, isInParagraph: false };
  }
  if (kind === 'text') {
    // An unindented line after a blank line ends the list.
    const isListEnd = !layout.isInParagraph && !/^\s/.test(visible);
    return { isInList: layout.isInList && !isListEnd, isInParagraph: true };
  }
  return { isInList: layout.isInList && isBlank, isInParagraph: false };
}

// Splits Markdown or plain text into paragraphs, with each line kept apart so
// a hit maps back to the line it came from. A heading is a paragraph of its
// own, and each list item starts a new one.
export function paragraphs(text: string): Piece[][] {
  const lines = text.split('\n');
  const visible = visibleLines(lines);
  const blocks: Piece[][] = [[]];
  let layout: Layout = { isInList: false, isInParagraph: false };
  lines.forEach((raw, index) => {
    const shown = visible[index];
    const kind = kindOf(raw, shown, layout);
    layout = nextLayout(kind, shown ?? '', layout);
    if (kind !== 'text') {
      blocks.push([]);
    }
    if (kind === 'break' || shown === undefined) {
      return;
    }
    const stripped = shown.replace(kind === 'heading' ? heading : listItem, '');
    blocks.at(-1)?.push({ line: index + 1, text: clean(stripped) });
    if (kind === 'heading') {
      blocks.push([]);
    }
  });
  return blocks.filter((block) => block.length > 0);
}

function splitSentences(block: Piece[]): Sentence[] {
  let text = '';
  const lineOf: number[] = [];
  for (const piece of block) {
    if (piece.text === '') {
      continue;
    }
    const chunk = text === '' ? piece.text : ` ${piece.text}`;
    text += chunk;
    // fill, not push(...): a spread of a long line exceeds the argument limit.
    const start = lineOf.length;
    lineOf.length = start + chunk.length;
    lineOf.fill(piece.line, start);
  }
  const sentences: Sentence[] = [];
  let start = 0;
  for (const match of text.matchAll(sentenceEnd)) {
    const end = match.index + match[0].length;
    if (abbreviations.test(text.slice(start, end))) {
      continue;
    }
    sentences.push({ text: text.slice(start, end), lineOf: lineOf.slice(start, end) });
    start = end;
  }
  sentences.push({ text: text.slice(start), lineOf: lineOf.slice(start) });
  return sentences
    .map((sentence) => {
      const lead = sentence.text.length - sentence.text.trimStart().length;
      const kept = sentence.text.trim();
      return { text: kept, lineOf: sentence.lineOf.slice(lead, lead + kept.length) };
    })
    .filter((sentence) => sentence.text !== '');
}

export function sentences(text: string): Sentence[] {
  return paragraphs(text).flatMap(splitSentences);
}

export function countWords(text: string): number {
  return text.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
}

function escape(text: string): string {
  return text.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&').replaceAll(' ', '\\s+');
}

const filler = new RegExp(`\\b(?:${fillerWords.map(escape).join('|')})\\b`, 'gi');
const hedge = new RegExp(`\\b(?:${hedgePhrases.map(escape).join('|')})\\b`, 'gi');

const excerptLength = 90;

function excerpt(text: string): string {
  return text.length > excerptLength ? `${text.slice(0, excerptLength - 3)}...` : text;
}

function lineAt(sentence: Sentence, index: number): number {
  return sentence.lineOf[index] ?? sentence.lineOf[0] ?? 1;
}

function whole(sentence: Sentence): { text: string; line: number; lastLine: number } {
  return {
    text: sentence.text,
    line: lineAt(sentence, 0),
    lastLine: lineAt(sentence, sentence.lineOf.length - 1),
  };
}

function wordHits(sentence: Sentence): ProseHit[] {
  const fillers = [...sentence.text.matchAll(filler)].map((match) => ({
    check: 'filler' as const,
    line: lineAt(sentence, match.index),
    message: `"${match[0]}" is filler. Delete it`,
    excerpt: excerpt(sentence.text),
    sentence: whole(sentence),
  }));
  const hedges = [...sentence.text.matchAll(hedge)].map((match) => ({
    check: 'hedge' as const,
    line: lineAt(sentence, match.index),
    message: `"${match[0]}" hedges. State the fact, or say what is unverified`,
    excerpt: excerpt(sentence.text),
    sentence: whole(sentence),
  }));
  return [...fillers, ...hedges];
}

export function softTellCount(text: string): number {
  return softTells.reduce((total, tell) => total + [...text.matchAll(tell.regex)].length, 0);
}

// Checks every sentence that touches a changed line. isChanged returns true for
// every line when the whole text is new, such as a PR body or a commit message.
export function checkText(
  text: string,
  isChanged: (line: number) => boolean,
  options: ProseOptions
): ProseHit[] {
  const changed = sentences(text).filter((sentence) => sentence.lineOf.some(isChanged));
  const perSentence = changed.flatMap((sentence) => {
    const words = countWords(sentence.text);
    const long =
      words > options.maxSentenceWords
        ? [
            {
              check: 'long-sentence' as const,
              line: lineAt(sentence, 0),
              message: `${String(words)} words. Split it to ${String(options.maxSentenceWords)} or fewer`,
              excerpt: excerpt(sentence.text),
              sentence: whole(sentence),
            },
          ]
        : [];
    return [...wordHits(sentence), ...long];
  });
  const words = changed.reduce((total, sentence) => total + countWords(sentence.text), 0);
  const tells = changed.reduce((total, sentence) => total + softTellCount(sentence.text), 0);
  const per1k = words === 0 ? 0 : (tells * 1000) / words;
  const first = changed[0];
  const density =
    first !== undefined && words >= softTellMinWords && per1k > softTellBudgetPer1k
      ? [
          {
            check: 'tells' as const,
            line: lineAt(first, 0),
            message: `${per1k.toFixed(1)} soft tells per 1k words over ${String(words)} words. Budget is ${String(softTellBudgetPer1k)}`,
            excerpt: 'Triads, rhetorical questions, "not just", sentence-initial But/And/So',
          },
        ]
      : [];
  return [...perSentence, ...density];
}
