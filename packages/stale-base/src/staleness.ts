export type Verdict = 'pass' | 'warn' | 'fail';

export type MergeStatus = 'clean' | 'conflict' | 'unknown';

export interface Counts {
  behind: number;
  ahead: number;
}

export interface MergeCheck {
  status: MergeStatus;
  conflicts: string[];
}

export interface OverlapFile {
  path: string;
  conflict: boolean;
}

const millisecondsPerDay = 24 * 60 * 60 * 1000;

export function parseCounts(output: string): Counts {
  const match = /^(\d+)\s+(\d+)\s*$/.exec(output);
  if (match === null) {
    throw new Error(`Cannot parse the commit counts: ${JSON.stringify(output)}`);
  }
  return { behind: Number(match[1]), ahead: Number(match[2]) };
}

export function parsePaths(output: string): string[] {
  return output.split('\0').filter((path) => path !== '');
}

export function parseMergeTree(status: number | null, output: string): MergeCheck {
  if (status === 0) {
    return { status: 'clean', conflicts: [] };
  }
  if (status === 1) {
    const conflicts = [...new Set(parsePaths(output).slice(1))].sort();
    return { status: 'conflict', conflicts };
  }
  return { status: 'unknown', conflicts: [] };
}

export function findOverlap(
  changedOnBase: readonly string[],
  changedOnBranch: readonly string[],
  conflicts: readonly string[]
): OverlapFile[] {
  const onBranch = new Set(changedOnBranch);
  const conflicted = new Set(conflicts);
  const paths = new Set([...changedOnBase.filter((path) => onBranch.has(path)), ...conflicts]);
  return [...paths].sort().map((path) => ({ path, conflict: conflicted.has(path) }));
}

export function ageInDays(date: Date, now: Date): number {
  return Math.max(0, Math.floor((now.getTime() - date.getTime()) / millisecondsPerDay));
}

export function decideVerdict(
  behind: number,
  maxBehind: number,
  merge: MergeStatus,
  overlapping: number
): Verdict {
  if (behind > maxBehind || merge === 'conflict') {
    return 'fail';
  }
  if (behind > 0 && overlapping > 0) {
    return 'warn';
  }
  return 'pass';
}

export interface BaseCommit {
  sha: string;
  tree: string;
  parents: string[];
}

export function parseCommits(output: string): BaseCommit[] {
  return output
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => {
      const [sha, tree, ...parents] = line.trim().split(' ');
      if (sha === undefined || tree === undefined) {
        throw new Error(`Cannot parse the commit line: ${JSON.stringify(line)}`);
      }
      return { sha, tree, parents };
    });
}

export function outsideParents(commits: readonly BaseCommit[]): string[] {
  const onBase = new Set(commits.map((commit) => commit.sha));
  const parents = commits.flatMap((commit) => commit.parents);
  return [...new Set(parents.filter((parent) => !onBase.has(parent)))];
}

export function mergeOnlyCandidates(
  commits: readonly BaseCommit[],
  treeOf: ReadonlyMap<string, string>
): BaseCommit[] {
  return commits.filter((commit) =>
    commit.parents.some((parent) => treeOf.get(parent) === commit.tree)
  );
}

export function keepsEveryParent(commit: BaseCommit, mergedTree: string | undefined): boolean {
  if (commit.parents.length === 1) {
    return true;
  }
  return commit.parents.length === 2 && mergedTree === commit.tree;
}
