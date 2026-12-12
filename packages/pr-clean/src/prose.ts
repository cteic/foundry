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
  // The whole sentence and its first line. Absent on the tells check, which
  // measures the changed text as a whole.
  sentence?: { text: string; line: number };
}

export interface ProseOptions {
  maxSentenceWords: number;
}

interface Piece {
  line: number;
  text: string;
}

const fence = /^\s*(?:```|~~~)/;
const listItem = /^\s*(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?/;
const heading = /^\s{0,3}#{1,6}\s+/;
// Lines that hold no sentences of the author's own: quoted evidence, table rows,
// HTML blocks, link definitions and indented code.
const skippedLine = /^(?:\s*>|\s*\||\s*<(?!!--)|\s*\[[^\]]+\]:\s|\t| {4,}(?![-*+]|\d+[.)]))/;
const abbreviations = /\b(?:e\.g|i\.e|etc|vs|cf|approx|no|Mr|Ms|Dr|St)\.$/i;
const sentenceEnd = /[.!?]+["')\]]*(?=\s|$)/g;

function clean(text: string): string {
  return text
    .replace(/<!--.*?-->/g, ' ')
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
  isInFence: boolean;
  isInComment: boolean;
  isInFrontmatter: boolean;
}

// Marks the lines that hold no prose at all: frontmatter, fenced code and HTML
// comments, including the lines that open and close them.
function hiddenLines(lines: readonly string[]): boolean[] {
  const scan: Scan = {
    isInFence: false,
    isInComment: false,
    isInFrontmatter: lines[0]?.trim() === '---',
  };
  return lines.map((raw, index) => {
    if (scan.isInFrontmatter) {
      scan.isInFrontmatter = index === 0 || raw.trim() !== '---';
      return true;
    }
    if (fence.test(raw)) {
      scan.isInFence = !scan.isInFence;
      return true;
    }
    if (scan.isInFence) {
      return true;
    }
    if (scan.isInComment || /^\s*<!--/.test(raw)) {
      scan.isInComment = !raw.includes('-->');
      return true;
    }
    return false;
  });
}

type LineKind = 'break' | 'heading' | 'item' | 'text';

function kindOf(raw: string, isHidden: boolean): LineKind {
  if (isHidden || raw.trim() === '' || skippedLine.test(raw) || raw.includes(allowMarker)) {
    return 'break';
  }
  if (heading.test(raw)) {
    return 'heading';
  }
  return listItem.test(raw) ? 'item' : 'text';
}

// Splits Markdown or plain text into paragraphs, with each line kept apart so
// a hit maps back to the line it came from. A heading is a paragraph of its
// own, and each list item starts a new one.
export function paragraphs(text: string): Piece[][] {
  const lines = text.split('\n');
  const hidden = hiddenLines(lines);
  const blocks: Piece[][] = [[]];
  lines.forEach((raw, index) => {
    const kind = kindOf(raw, hidden[index] === true);
    if (kind !== 'text') {
      blocks.push([]);
    }
    if (kind === 'break') {
      return;
    }
    const stripped = raw.replace(kind === 'heading' ? heading : listItem, '');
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
    lineOf.push(...Array.from({ length: chunk.length }, () => piece.line));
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

function whole(sentence: Sentence): { text: string; line: number } {
  return { text: sentence.text, line: lineAt(sentence, 0) };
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
