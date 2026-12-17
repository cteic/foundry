import { visibleLines } from './markdown-lines.ts';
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
  // The last source line of the sentence, set when lines that hold only code
  // or markup follow it in the same paragraph.
  endLine?: number;
  // The sentence's position in the text, so two sentences with the same words
  // stay apart.
  index?: number;
}

export interface ProseHit {
  check: 'filler' | 'hedge' | 'long-sentence' | 'tells';
  line: number;
  message: string;
  excerpt: string;
  // The whole sentence, cleaned of Markdown, with its first and last lines.
  // Absent on the tells check, which measures the changed text as a whole.
  sentence?: SentenceSpan;
}

export interface SentenceSpan {
  text: string;
  line: number;
  lastLine: number;
  index: number;
}

export interface ProseOptions {
  maxSentenceWords: number;
}

interface Piece {
  line: number;
  text: string;
}

const listItem = /^\s*(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?/;
const heading = /^\s{0,3}#{1,6}\s+/;
// Lines that hold no sentences of the author's own: quoted evidence, table rows,
// HTML blocks and link definitions.
const skippedLine = /^(?:\s*>|\s*\||\s*<|\s*\[[^\]]+\]:\s)/;
const abbreviations = /\b(?:e\.g|i\.e|etc|vs|cf|approx|no|Mr|Ms|Dr|St)\.$/i;
const sentenceEnd = /[.!?]+["'’”)\]]*(?=\s|$)/g;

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

type LineKind = 'break' | 'heading' | 'item' | 'text';

interface Layout {
  isInList: boolean;
  isInParagraph: boolean;
  // Where the text of the current list item starts, such as 2 for "- item".
  contentIndent: number;
}

const outside: Layout = { isInList: false, isInParagraph: false, contentIndent: 0 };

function indentOf(text: string): number {
  const lead = /^[ \t]*/.exec(text)?.[0] ?? '';
  return lead.replaceAll('\t', '    ').length;
}

// A line that continues a paragraph is prose at any indentation. Otherwise a
// line indented 4 or more beyond its list item's text, or beyond the margin
// outside a list, is indented code.
function isIndentedCode(visible: string, layout: Layout): boolean {
  if (layout.isInParagraph) {
    return false;
  }
  const indent = indentOf(visible);
  const margin = layout.isInList && indent >= layout.contentIndent ? layout.contentIndent : 0;
  return indent - margin >= 4;
}

function kindOf(raw: string, visible: string | undefined, layout: Layout): LineKind {
  if (visible === undefined || visible.trim() === '' || raw.includes(allowMarker)) {
    return 'break';
  }
  if (isIndentedCode(visible, layout)) {
    return 'break';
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
  if (kind === 'item') {
    return {
      isInList: true,
      isInParagraph: true,
      contentIndent: listItem.exec(visible)?.[0].length ?? 0,
    };
  }
  if (kind === 'heading') {
    return outside;
  }
  if (kind === 'text') {
    // After a blank line, a line left of the item's text ends the list.
    const isListEnd = !layout.isInParagraph && indentOf(visible) < layout.contentIndent;
    return layout.isInList && !isListEnd
      ? { ...layout, isInParagraph: true }
      : { ...outside, isInParagraph: true };
  }
  const isBlank = visible.trim() === '';
  return { ...layout, isInList: layout.isInList && isBlank, isInParagraph: false };
}

// Splits Markdown or plain text into paragraphs, with each line kept apart so
// a hit maps back to the line it came from. A heading is a paragraph of its
// own, and each list item starts a new one.
export function paragraphs(text: string): Piece[][] {
  const lines = text.split('\n');
  const visible = visibleLines(lines);
  const blocks: Piece[][] = [[]];
  let layout: Layout = outside;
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
  const kept = sentences
    .map((sentence) => {
      const lead = sentence.text.length - sentence.text.trimStart().length;
      const trimmed = sentence.text.trim();
      return { text: trimmed, lineOf: sentence.lineOf.slice(lead, lead + trimmed.length) };
    })
    .filter((sentence) => sentence.text !== '');
  // Lines at the end of the paragraph that hold only code still belong to the
  // last sentence, so its source span keeps them.
  const last = kept.at(-1);
  const blockEnd = block.at(-1)?.line;
  return last === undefined || blockEnd === undefined
    ? kept
    : [...kept.slice(0, -1), { ...last, endLine: blockEnd }];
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

function whole(sentence: Sentence): SentenceSpan {
  return {
    text: sentence.text,
    line: lineAt(sentence, 0),
    lastLine: sentence.endLine ?? lineAt(sentence, sentence.lineOf.length - 1),
    index: sentence.index ?? 0,
  };
}

// A sentence touches a change on any line of its source span, including lines
// of code after it that hold no words of its own.
function touchesChange(sentence: Sentence, isChanged: (line: number) => boolean): boolean {
  const { line, lastLine } = whole(sentence);
  for (let current = line; current <= lastLine; current += 1) {
    if (isChanged(current)) {
      return true;
    }
  }
  return false;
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
  const changed = sentences(text)
    .map((sentence, index) => ({ ...sentence, index }))
    .filter((sentence) => touchesChange(sentence, isChanged));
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
