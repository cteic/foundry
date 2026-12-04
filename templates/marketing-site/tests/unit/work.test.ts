import { describe, expect, it } from 'vitest';

import type { WorkData } from '../../src/lib/work';
import { publishedWork, splitFeatured, workPath, workSchema } from '../../src/lib/work';

const base = {
  title: 'Example',
  project: 'Example',
  role: 'Design + Engineering',
  period: '2026 - present',
  headline: 'A headline.',
  tech: ['TypeScript'],
  order: 1,
};

function entry(id: string, overrides: Partial<WorkData> = {}): { id: string; data: WorkData } {
  return { id, data: workSchema.parse({ ...base, ...overrides }) };
}

describe('workSchema', () => {
  it('defaults draft to false', () => {
    expect(workSchema.parse(base).draft).toBe(false);
  });

  it('rejects a case study with no tech listed', () => {
    expect(workSchema.safeParse({ ...base, tech: [] }).success).toBe(false);
  });

  it('rejects a repo that is not a URL', () => {
    expect(workSchema.safeParse({ ...base, repo: 'cteic/example' }).success).toBe(false);
  });
});

describe('publishedWork', () => {
  it('drops drafts and sorts by order', () => {
    const result = publishedWork([
      entry('third', { order: 3 }),
      entry('hidden', { order: 0, draft: true }),
      entry('first', { order: 1 }),
      entry('second', { order: 2 }),
    ]);
    expect(result.map((e) => e.id)).toEqual(['first', 'second', 'third']);
  });

  it('breaks order ties by id so the build is stable', () => {
    const result = publishedWork([entry('b'), entry('a')]);
    expect(result.map((e) => e.id)).toEqual(['a', 'b']);
  });
});

describe('splitFeatured', () => {
  it('pulls the featured entry out of the list', () => {
    const { featured, rest } = splitFeatured([
      entry('a'),
      entry('lead', { featured: true }),
      entry('b'),
    ]);
    expect(featured?.id).toBe('lead');
    expect(rest.map((e) => e.id)).toEqual(['a', 'b']);
  });

  it('returns every entry when none is featured', () => {
    const { featured, rest } = splitFeatured([entry('a'), entry('b')]);
    expect(featured).toBeUndefined();
    expect(rest).toHaveLength(2);
  });
});

describe('workPath', () => {
  it('builds a trailing-slash path under /work', () => {
    expect(workPath('example')).toBe('/work/example/');
  });
});
