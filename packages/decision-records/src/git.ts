import { execFileSync } from 'node:child_process';

export class GitError extends Error {}

export interface Base {
  ref: string;
  sha: string;
}

function stderrOf(error: unknown): string {
  if (error instanceof Error && 'stderr' in error && typeof error.stderr === 'string') {
    return error.stderr.trim();
  }
  return error instanceof Error ? error.message : String(error);
}

export function git(cwd: string, args: readonly string[]): string {
  try {
    return execFileSync('git', args, {
      cwd,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      stdio: ['pipe', 'pipe', 'pipe'],
    });
  } catch (error) {
    throw new GitError(stderrOf(error));
  }
}

export function resolveBase(cwd: string, ref: string): Base {
  try {
    git(cwd, ['rev-parse', '--verify', '--quiet', `${ref}^{commit}`]);
  } catch {
    throw new GitError(
      `Cannot find the base ref "${ref}". Fetch it first, or pass another --base.`
    );
  }
  try {
    return { ref, sha: git(cwd, ['merge-base', ref, 'HEAD']).trim() };
  } catch {
    throw new GitError(
      `No common ancestor between "${ref}" and HEAD. A shallow clone causes this: fetch full history (fetch-depth: 0 in actions/checkout).`
    );
  }
}

export function namesAt(cwd: string, sha: string, dir: string): string[] {
  return git(cwd, ['ls-tree', '--name-only', '-z', sha, '--', `${dir}/`])
    .split('\0')
    .filter((path) => path !== '')
    .map((path) => path.slice(path.lastIndexOf('/') + 1));
}

export function textAt(cwd: string, sha: string, path: string): string {
  return git(cwd, ['show', `${sha}:./${path}`]);
}
