import { describe, expect, it } from 'vitest';

import {
  buildBreadcrumbList,
  buildCaseStudy,
  buildGraph,
  buildOrganization,
  countWords,
} from '../../src/lib/structured-data';

const siteUrl = 'https://example.com/';

describe('buildOrganization', () => {
  it('identifies the site owner as the company', () => {
    expect(buildOrganization(siteUrl)).toMatchObject({
      '@type': 'Organization',
      '@id': 'https://example.com/#organization',
      url: 'https://example.com/',
    });
  });
});

describe('buildCaseStudy', () => {
  const input = {
    title: 'Example',
    description: 'A surf forecast.',
    path: '/work/example/',
    headline: 'A surf forecast that returns a decision.',
    project: 'Example',
    tech: ['TypeScript'],
    repo: 'https://github.com/example/example',
    siteUrl,
  };

  it('credits the organization as author and creator', () => {
    const node = buildCaseStudy(input);
    expect(node).toMatchObject({
      '@type': 'Article',
      '@id': 'https://example.com/work/example/#article',
      author: { '@id': 'https://example.com/#organization' },
      about: { name: 'Example', creator: { '@id': 'https://example.com/#organization' } },
    });
  });

  it('points the project at its live URL before its repo', () => {
    const node = buildCaseStudy({ ...input, url: 'https://example.org' });
    expect(node.about).toMatchObject({ url: 'https://example.org' });
  });

  it('falls back to the repo when there is no live URL', () => {
    expect(buildCaseStudy(input).about).toMatchObject({
      url: 'https://github.com/example/example',
    });
  });

  it('omits wordCount when it is zero', () => {
    expect(buildCaseStudy({ ...input, wordCount: 0 })).not.toHaveProperty('wordCount');
  });
});

describe('buildBreadcrumbList', () => {
  it('numbers items from 1 with absolute URLs', () => {
    const list = buildBreadcrumbList(
      [
        { name: 'Home', path: '/' },
        { name: 'Example', path: '/work/example/' },
      ],
      siteUrl
    );
    expect(list.itemListElement).toEqual([
      { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://example.com/' },
      {
        '@type': 'ListItem',
        position: 2,
        name: 'Example',
        item: 'https://example.com/work/example/',
      },
    ]);
  });
});

describe('buildGraph', () => {
  it('wraps nodes in one schema.org graph', () => {
    expect(buildGraph([{ '@type': 'Thing' }])).toEqual({
      '@context': 'https://schema.org',
      '@graph': [{ '@type': 'Thing' }],
    });
  });
});

describe('countWords', () => {
  it('counts prose and ignores code and markup', () => {
    const md =
      '## Heading\n\nTwo words.\n\n```ts\nconst ignored = 1;\n```\n\n[link text](https://x.y) `code`';
    expect(countWords(md)).toBe(5);
  });
});
