const ignorePathFlag = '--ignore-path';
const ignorePathAssignment = `${ignorePathFlag}=`;

/** Prettier's own default, read only while no --ignore-path is passed. */
export const defaultIgnoreFile = '.prettierignore';

export interface PrettierInvocation {
  /** Whether the command runs Prettier at all. */
  usesPrettier: boolean;
  /** Files passed with --ignore-path, in command order. */
  ignorePaths: string[];
}

function isPrettierToken(token: string): boolean {
  const bare = token.replace(/\.(c|m)?js$/, '');
  return bare === 'prettier' || bare.endsWith('/prettier');
}

/** Read a package script and work out how it invokes Prettier. */
export function parsePrettierCommand(command: string): PrettierInvocation {
  const tokens = command.split(/\s+/).filter((token) => token !== '');
  const ignorePaths: string[] = [];
  tokens.forEach((token, index) => {
    if (token === ignorePathFlag) {
      const value = tokens[index + 1];
      if (value !== undefined && !value.startsWith('-')) {
        ignorePaths.push(value);
      }
      return;
    }
    if (token.startsWith(ignorePathAssignment)) {
      ignorePaths.push(token.slice(ignorePathAssignment.length));
    }
  });
  return { usesPrettier: tokens.some(isPrettierToken), ignorePaths };
}

/**
 * The ignore files Prettier actually reads for a command.
 *
 * Passing --ignore-path once stops Prettier reading .prettierignore on its own, so a
 * command that names only a shared file silently drops the repo's local ignores.
 */
export function effectiveIgnoreFiles(invocation: PrettierInvocation): string[] {
  return invocation.ignorePaths.length > 0 ? invocation.ignorePaths : [defaultIgnoreFile];
}

/** The meaningful lines of an ignore file: no blanks, no comments. */
export function ignorePatterns(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '' && !line.startsWith('#'));
}

/**
 * Whether one ignore pattern covers a lockfile name.
 *
 * Only the shapes a lockfile pattern takes are handled: a bare name, a `**\/` prefix,
 * a leading slash, and a `*.ext` suffix. A pattern with no slash matches at any depth,
 * which is why the name alone is enough to decide.
 */
export function patternCovers(pattern: string, name: string): boolean {
  const isNegated = pattern.startsWith('!');
  const bare = pattern
    .replace(/^!/, '')
    .replace(/^\*\*\//, '')
    .replace(/^\//, '');
  if (isNegated) {
    return false;
  }
  if (bare === name) {
    return true;
  }
  return bare.startsWith('*.') && name.endsWith(bare.slice(1));
}

/** Whether any pattern in the set covers the lockfile. */
export function coversLockfile(patterns: string[], name: string): boolean {
  return patterns.some((pattern) => patternCovers(pattern, name));
}
