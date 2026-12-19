import { describe, expect, it } from 'vitest';

import {
  ageInDays,
  decideVerdict,
  findOverlap,
  keepsEveryParent,
  mergeOnlyCandidates,
  outsideParents,
  parseCommits,
  parseCounts,
  parseMergeTree,
  parsePaths,
} from './staleness.ts';

describe('parseCounts', () => {
  it('reads behind then ahead from rev-list --left-right --count', () => {
    expect(parseCounts('7\t3\n')).toEqual({ behind: 7, ahead: 3 });
  });

  it('throws on output it does not know', () => {
    expect(() => parseCounts('fatal: bad revision')).toThrow('Cannot parse the commit counts');
  });
});

describe('parsePaths', () => {
  it('splits on NUL and keeps spaces and newlines inside a path', () => {
    expect(parsePaths('a.ts\0dir/b c.ts\0odd\nname.ts\0')).toEqual([
      'a.ts',
      'dir/b c.ts',
      'odd\nname.ts',
    ]);
  });
});

describe('parseMergeTree', () => {
  it('reports a clean merge on exit 0', () => {
    expect(parseMergeTree(0, 'abc123\0')).toEqual({ status: 'clean', conflicts: [] });
  });

  it('lists the conflicted paths on exit 1, without the tree id', () => {
    expect(parseMergeTree(1, 'abc123\0src/b.ts\0src/a.ts\0src/a.ts\0')).toEqual({
      status: 'conflict',
      conflicts: ['src/a.ts', 'src/b.ts'],
    });
  });

  it.each([129, 128, null])('reports unknown on exit %s', (status) => {
    expect(parseMergeTree(status, '')).toEqual({ status: 'unknown', conflicts: [] });
  });
});

describe('findOverlap', () => {
  it('keeps the paths both sides changed, sorted, and marks conflicts', () => {
    expect(
      findOverlap(
        ['src/b.ts', 'src/a.ts', 'base-only.ts'],
        ['src/a.ts', 'src/b.ts', 'mine.ts'],
        ['src/b.ts']
      )
    ).toEqual([
      { path: 'src/a.ts', conflict: false },
      { path: 'src/b.ts', conflict: true },
    ]);
  });

  it('adds a conflicted path that neither list holds, such as a rename target', () => {
    expect(findOverlap(['old.ts'], ['other.ts'], ['new.ts'])).toEqual([
      { path: 'new.ts', conflict: true },
    ]);
  });
});

describe('ageInDays', () => {
  it('counts whole days', () => {
    expect(ageInDays(new Date('2026-01-01T12:00:00Z'), new Date('2026-01-25T11:00:00Z'))).toBe(23);
  });

  it('never goes below 0 when a commit date is in the future', () => {
    expect(ageInDays(new Date('2026-02-01T00:00:00Z'), new Date('2026-01-01T00:00:00Z'))).toBe(0);
  });
});

describe('decideVerdict', () => {
  it.each([
    [0, 0, 'clean', 0, 'pass'],
    [1, 0, 'clean', 0, 'fail'],
    [3, 5, 'clean', 0, 'pass'],
    [3, 5, 'clean', 2, 'warn'],
    [3, 5, 'conflict', 1, 'fail'],
    [3, 5, 'unknown', 0, 'pass'],
    [6, 5, 'clean', 0, 'fail'],
  ] as const)(
    '%i behind of %i allowed, merge %s, %i overlapping files: %s',
    (behind, maxBehind, merge, overlapping, verdict) => {
      expect(decideVerdict(behind, maxBehind, merge, overlapping)).toBe(verdict);
    }
  );
});

describe('parseCommits', () => {
  it('reads the sha, the tree and every parent from each line', () => {
    expect(parseCommits('m1 t1 p1 d1\nc2 t2 p2\n')).toEqual([
      { sha: 'm1', tree: 't1', parents: ['p1', 'd1'] },
      { sha: 'c2', tree: 't2', parents: ['p2'] },
    ]);
  });

  it('reads no commits from empty output', () => {
    expect(parseCommits('')).toEqual([]);
  });
});

describe('outsideParents', () => {
  it('keeps the parents that are not themselves base-only commits, once each', () => {
    const commits = [
      { sha: 'm2', tree: 't2', parents: ['m1', 'd2'] },
      { sha: 'm1', tree: 't1', parents: ['root', 'd1'] },
      { sha: 'x', tree: 't3', parents: ['d1'] },
    ];

    expect(outsideParents(commits)).toEqual(['d2', 'root', 'd1']);
  });
});

describe('mergeOnlyCandidates', () => {
  it('keeps a merge whose tree equals a parent the branch has', () => {
    const commits = [
      { sha: 'm2', tree: 'tree-d2', parents: ['m1', 'd2'] },
      { sha: 'm1', tree: 'tree-d1', parents: ['root', 'd1'] },
    ];
    const treeOf = new Map([
      ['d2', 'tree-d2'],
      ['root', 'tree-root'],
      ['d1', 'tree-d1'],
    ]);

    expect(mergeOnlyCandidates(commits, treeOf).map((commit) => commit.sha)).toEqual(['m2', 'm1']);
  });

  it('leaves out a commit that changes files, and a merge that carries such a commit', () => {
    const commits = [
      { sha: 'm', tree: 'tree-m', parents: ['hotfix', 'd1'] },
      { sha: 'hotfix', tree: 'tree-hotfix', parents: ['root'] },
    ];
    const treeOf = new Map([
      ['d1', 'tree-d1'],
      ['root', 'tree-root'],
    ]);

    expect(mergeOnlyCandidates(commits, treeOf)).toEqual([]);
  });

  it('leaves out a merge that keeps the tree of a base-only parent, which the branch lacks', () => {
    const commits = [
      { sha: 'ours', tree: 'tree-hotfix', parents: ['hotfix', 'd1'] },
      { sha: 'hotfix', tree: 'tree-hotfix', parents: ['root'] },
    ];
    const treeOf = new Map([
      ['d1', 'tree-d1'],
      ['root', 'tree-root'],
    ]);

    expect(mergeOnlyCandidates(commits, treeOf)).toEqual([]);
  });
});

describe('keepsEveryParent', () => {
  const merge = { sha: 'm', tree: 'tree-d', parents: ['a', 'd'] };

  it('accepts a commit with one parent', () => {
    expect(keepsEveryParent({ sha: 'e', tree: 't', parents: ['p'] }, undefined)).toBe(true);
  });

  it('accepts a merge whose tree is the clean merge of its parents', () => {
    expect(keepsEveryParent(merge, 'tree-d')).toBe(true);
  });

  it('rejects a merge that discards a parent, such as git merge -s ours', () => {
    expect(keepsEveryParent({ ...merge, tree: 'tree-a' }, 'tree-d')).toBe(false);
  });

  it('rejects a merge whose parents conflict, and an octopus merge', () => {
    expect(keepsEveryParent(merge, undefined)).toBe(false);
    expect(keepsEveryParent({ ...merge, parents: ['a', 'b', 'c'] }, 'tree-d')).toBe(false);
  });
});
