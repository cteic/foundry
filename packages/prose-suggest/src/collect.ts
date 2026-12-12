import {
  checkText,
  defaultMaxSentenceWords,
  defaultProseFiles,
  diffAddedLines,
  fileAtHead,
  globToRegExp,
  listCommits,
  parseAddedLines,
  resolveBase,
} from '@cteic/pr-clean';

export interface Flagged {
  // Where the sentence is: "docs/guide.md:12", "commit 4f2a9c1" or "PR body:3".
  place: string;
  sentence: string;
  problems: string[];
}

export interface CollectOptions {
  base: string | undefined;
  prBody: string | undefined;
  proseFiles: readonly string[];
  maxSentenceWords: number;
}

export const defaultCollectOptions: CollectOptions = {
  base: undefined,
  prBody: undefined,
  proseFiles: defaultProseFiles,
  maxSentenceWords: defaultMaxSentenceWords,
};

// Groups the hits of one text by sentence, so the model sees each sentence once
// with every problem pr-clean found in it.
export interface FlagInput {
  text: string;
  isChanged: (line: number) => boolean;
  maxSentenceWords: number;
  placeOf: (line: number) => string;
}

export function flagSentences({
  text,
  isChanged,
  maxSentenceWords,
  placeOf,
}: FlagInput): Flagged[] {
  const bySentence = new Map<string, Flagged>();
  for (const hit of checkText(text, isChanged, { maxSentenceWords })) {
    if (hit.sentence === undefined) {
      continue;
    }
    const key = `${String(hit.sentence.line)}:${hit.sentence.text}`;
    const flagged = bySentence.get(key) ?? {
      place: placeOf(hit.sentence.line),
      sentence: hit.sentence.text,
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

export function collect(root: string, options: CollectOptions): Flagged[] {
  const base = resolveBase(root, options.base);
  const globs = options.proseFiles.map(globToRegExp);
  const changedByPath = new Map<string, Set<number>>();
  for (const added of parseAddedLines(diffAddedLines(root, base))) {
    if (globs.some((glob) => glob.test(added.path))) {
      const changed = changedByPath.get(added.path) ?? new Set<number>();
      changed.add(added.line);
      changedByPath.set(added.path, changed);
    }
  }
  const limit = options.maxSentenceWords;
  const inFiles = [...changedByPath].flatMap(([path, changed]) =>
    flagSentences({
      text: fileAtHead(root, path) ?? '',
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
  return [...inCommits, ...inFiles, ...inBody];
}
