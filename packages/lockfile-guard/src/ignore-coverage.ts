import { posix } from 'node:path';

const ignorePathFlag = '--ignore-path';
const ignorePathAssignment = `${ignorePathFlag}=`;
const globCharacters: Record<string, string> = { '*': '[^/]*', '?': '[^/]' };

/** The repo's own ignore file, named in the fix a report prints. */
export const defaultIgnoreFile = '.prettierignore';

/** Prettier's own defaults, read only while no --ignore-path is passed. */
export const defaultIgnoreFiles = ['.gitignore', defaultIgnoreFile] as const;

export interface PrettierInvocation {
  /** Files passed with --ignore-path, in command order. */
  ignorePaths: string[];
}

function isPrettierToken(token: string): boolean {
  const bare = token.replace(/\.(c|m)?js$/, '');
  return bare === 'prettier' || bare.endsWith('/prettier');
}

/**
 * One shell piece: whitespace, an operator, a quoted string, an escaped character, or a
 * run of plain characters. Adjacent pieces that are not whitespace or operators form one
 * word, so `--ignore-path="a b"` stays together.
 */
const shellPiece = /\s+|&&|\|\||[;&|]|'[^']*'?|"(?:\\[\s\S]|[^"\\])*"?|\\[\s\S]?|[^\s;&|'"\\]+/g;

function unquote(piece: string): string {
  if (piece.startsWith("'")) {
    return piece.replace(/^'|'$/g, '');
  }
  if (piece.startsWith('"')) {
    return piece.replace(/^"|"$/g, '').replace(/\\(["\\$`])/g, '$1');
  }
  return piece.startsWith('\\') ? piece.slice(1) : piece;
}

/**
 * Split a package script into its simple commands, as the shell would, without running
 * it. Quotes are removed, a quoted path with spaces stays one word, and `&&`, `||`,
 * `;`, `|` and `&` end a command.
 */
export function splitCommands(script: string): string[][] {
  const commands: string[][] = [];
  let words: string[] = [];
  let word: string | undefined;
  for (const [piece] of script.matchAll(shellPiece)) {
    const isSpace = /^\s/.test(piece);
    const isOperator = /^[;&|]/.test(piece);
    if ((isSpace || isOperator) && word !== undefined) {
      words.push(word);
      word = undefined;
    }
    if (isOperator) {
      commands.push(words);
      words = [];
    }
    if (!isSpace && !isOperator) {
      word = (word ?? '') + unquote(piece);
    }
  }
  if (word !== undefined) {
    words.push(word);
  }
  return [...commands, words].filter((command) => command.length > 0);
}

function ignorePathsOf(words: string[]): string[] {
  const ignorePaths: string[] = [];
  words.forEach((word, index) => {
    if (word === ignorePathFlag) {
      const value = words[index + 1];
      if (value !== undefined && !value.startsWith('-')) {
        ignorePaths.push(value);
      }
      return;
    }
    if (word.startsWith(ignorePathAssignment)) {
      ignorePaths.push(word.slice(ignorePathAssignment.length));
    }
  });
  return ignorePaths;
}

/**
 * Every Prettier invocation in a package script. Each keeps its own --ignore-path files,
 * because one command's flags never reach another.
 */
export function prettierInvocations(script: string): PrettierInvocation[] {
  return splitCommands(script)
    .filter((words) => words.some(isPrettierToken))
    .map((words) => ({ ignorePaths: ignorePathsOf(words) }));
}

/**
 * The ignore files Prettier actually reads for a command.
 *
 * Passing --ignore-path once stops Prettier reading .gitignore and .prettierignore on its
 * own, so a command that names only a shared file silently drops the repo's local ignores.
 */
export function effectiveIgnoreFiles(invocation: PrettierInvocation): string[] {
  return invocation.ignorePaths.length > 0 ? invocation.ignorePaths : [...defaultIgnoreFiles];
}

/** The meaningful lines of an ignore file: no blanks, no comments. */
export function ignorePatterns(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '' && !line.startsWith('#'));
}

/** A lockfile's path relative to the directory of the ignore file that judges it. */
export function pathFromIgnoreFile(ignoreFile: string, lockfilePath: string): string {
  return posix.relative(posix.dirname(ignoreFile), lockfilePath);
}

interface IgnoreRule {
  isNegated: boolean;
  isDirectoryOnly: boolean;
  matcher: RegExp;
}

function segmentSource(segment: string): string {
  return segment.replace(/[*?.+^${}()|[\]\\]/g, (char) => globCharacters[char] ?? `\\${char}`);
}

function globSource(segments: string[]): string {
  return segments
    .map((segment, index) => {
      const isLast = index === segments.length - 1;
      if (segment === '**') {
        return isLast ? '.*' : '(?:.*/)?';
      }
      return isLast ? segmentSource(segment) : `${segmentSource(segment)}/`;
    })
    .join('');
}

/**
 * Read one line with gitignore rules: a leading `!` negates, a trailing slash matches
 * directories only, and a slash anywhere else anchors the pattern to the ignore file's
 * directory. A pattern with no such slash matches at any depth.
 */
function parseRule(pattern: string): IgnoreRule {
  const isNegated = pattern.startsWith('!');
  const body = isNegated ? pattern.slice(1) : pattern;
  const isDirectoryOnly = body.endsWith('/');
  const trimmed = body.replace(/\/+$/, '');
  const isAnchored = trimmed.includes('/');
  const source = globSource(trimmed.replace(/^\//, '').split('/'));
  const matcher = new RegExp(isAnchored ? `^${source}$` : `^(?:.*/)?${source}$`);
  return { isNegated, isDirectoryOnly, matcher };
}

function isIgnoredEntry(rules: IgnoreRule[], path: string, isDirectory: boolean): boolean {
  return rules.reduce((ignored, rule) => {
    const isApplicable = (isDirectory || !rule.isDirectoryOnly) && rule.matcher.test(path);
    return isApplicable ? !rule.isNegated : ignored;
  }, false);
}

/**
 * Whether one ignore file's patterns ignore a path, read in order as Prettier reads them:
 * a later `!` line re-includes a match, and nothing re-includes a path whose directory is
 * already ignored. The path is relative to the ignore file's directory.
 */
export function coversLockfile(patterns: string[], path: string): boolean {
  const rules = patterns.map(parseRule);
  const segments = path.split('/');
  return segments.some((_, index) =>
    isIgnoredEntry(rules, segments.slice(0, index + 1).join('/'), index < segments.length - 1)
  );
}

/** Whether one ignore pattern on its own covers a path. */
export function patternCovers(pattern: string, path: string): boolean {
  return coversLockfile([pattern], path);
}
