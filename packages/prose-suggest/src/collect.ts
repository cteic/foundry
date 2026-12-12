import {
  checkText,
  defaultMaxSentenceWords,
  defaultProseFiles,
  diffAddedLines,
  dropIgnored,
  fileAtHead,
  firstMatch,
  listCommits,
  loadConfig,
  parseAddedLines,
  resolveBase,
  visibleLines,
} from '@cteic/pr-clean';

export interface Flagged {
  // Where the sentence is: "docs/guide.md:12", "commit 4f2a9c1" or "PR body:3".
  place: string;
  // The sentence as the lint check read it, with code and link targets removed.
  sentence: string;
  // The Markdown lines the sentence came from, as written.
  source: string;
  problems: string[];
}

// Flags from the command line. An undefined value falls back to the repo's
// pr-clean config, then to the pr-clean default.
export interface CollectOptions {
  base: string | undefined;
  prBody: string | undefined;
  proseFiles: readonly string[] | undefined;
  maxSentenceWords: number | undefined;
}

export interface FlagInput {
  text: string;
  isChanged: (line: number) => boolean;
  maxSentenceWords: number;
  placeOf: (line: number) => string;
}

// Groups the hits of one text by sentence, so the model sees each sentence once
// with every problem pr-clean found in it.
export function flagSentences({
  text,
  isChanged,
  maxSentenceWords,
  placeOf,
}: FlagInput): Flagged[] {
  // Comments and code blocks are hidden, so the source sent to the model holds
  // only what the scanner read.
  const lines = visibleLines(text.split('\n')).map((line) => (line ?? '').trimEnd());
  const bySentence = new Map<string, Flagged>();
  for (const hit of checkText(text, isChanged, { maxSentenceWords })) {
    if (hit.sentence === undefined) {
      continue;
    }
    const { line, lastLine } = hit.sentence;
    const key = `${String(line)}:${hit.sentence.text}`;
    const flagged = bySentence.get(key) ?? {
      place: placeOf(line),
      sentence: hit.sentence.text,
      source: lines
        .slice(line - 1, lastLine)
        .join('\n')
        .trim(),
      problems: [],
    };
    flagged.problems.push(`${hit.check}: ${hit.message}`);
    bySentence.set(key, flagged);
  }
  return [...bySentence.values()];
}

function commitBody(message: string): string {
  const [, ...body] = message.split('\n');
  return ['', ...body].join('\n');
}

// Reads the same text as pr-clean --prose, with the repo's ignore list, file
// globs and word limit, so nothing the gate skips is sent to the model.
export interface Collected {
  items: Flagged[];
  maxSentenceWords: number;
}

export function collect(root: string, options: CollectOptions): Collected {
  const config = loadConfig(root);
  const globs = options.proseFiles ?? config.proseFiles ?? defaultProseFiles;
  const limit = options.maxSentenceWords ?? config.maxSentenceWords ?? defaultMaxSentenceWords;
  const base = resolveBase(root, options.base ?? config.base);
  const added = dropIgnored(parseAddedLines(diffAddedLines(root, base)), config.ignore ?? []);
  const changedByPath = new Map<string, Set<number>>();
  for (const line of added.filter((entry) => firstMatch(entry.path, globs) !== undefined)) {
    const changed = changedByPath.get(line.path) ?? new Set<number>();
    changed.add(line.line);
    changedByPath.set(line.path, changed);
  }
  const inFiles = [...changedByPath].flatMap(([path, changed]) =>
    flagSentences({
      text: fileAtHead(root, path),
      isChanged: (line) => changed.has(line),
      maxSentenceWords: limit,
      placeOf: (line) => `${path}:${String(line)}`,
    })
  );
  const inCommits = listCommits(root, base).flatMap((commit) =>
    flagSentences({
      text: commitBody(commit.message),
      isChanged: () => true,
      maxSentenceWords: limit,
      placeOf: () => `commit ${commit.hash.slice(0, 7)}`,
    })
  );
  const inBody = flagSentences({
    text: options.prBody ?? '',
    isChanged: () => true,
    maxSentenceWords: limit,
    placeOf: (line) => `PR body:${String(line)}`,
  });
  return { items: [...inCommits, ...inFiles, ...inBody], maxSentenceWords: limit };
}
