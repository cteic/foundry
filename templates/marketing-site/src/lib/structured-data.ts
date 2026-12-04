import {
  GITHUB_URL,
  ORGANIZATION_NAME,
  SITE_DESCRIPTION,
  SITE_SHORT_NAME,
  SITE_TITLE,
  SITE_URL,
} from '../consts';

export type JsonLdNode = Record<string, unknown>;

export const ORGANIZATION_ID = '#organization';
export const WEBSITE_ID = '#website';

export function absoluteUrl(path: string, siteUrl: string = SITE_URL): string {
  return new URL(path, siteUrl).href;
}

export function nodeId(fragment: string, siteUrl: string = SITE_URL): string {
  return absoluteUrl('/', siteUrl) + fragment;
}

export function buildOrganization(siteUrl: string = SITE_URL): JsonLdNode {
  return {
    '@type': 'Organization',
    '@id': nodeId(ORGANIZATION_ID, siteUrl),
    name: ORGANIZATION_NAME,
    alternateName: SITE_SHORT_NAME,
    url: absoluteUrl('/', siteUrl),
    description: SITE_DESCRIPTION,
    logo: absoluteUrl('/img/icon-512.png', siteUrl),
    sameAs: [GITHUB_URL],
  };
}

export function buildWebSite(siteUrl: string = SITE_URL): JsonLdNode {
  return {
    '@type': 'WebSite',
    '@id': nodeId(WEBSITE_ID, siteUrl),
    name: SITE_TITLE,
    url: absoluteUrl('/', siteUrl),
    description: SITE_DESCRIPTION,
    inLanguage: 'en',
    publisher: { '@id': nodeId(ORGANIZATION_ID, siteUrl) },
  };
}

export interface CaseStudyInput {
  title: string;
  description: string;
  path: string;
  headline: string;
  project: string;
  tech: readonly string[];
  url?: string | undefined;
  repo?: string | undefined;
  wordCount?: number;
  siteUrl?: string | undefined;
}

export function buildCaseStudy(input: CaseStudyInput): JsonLdNode {
  const siteUrl = input.siteUrl ?? SITE_URL;
  const url = absoluteUrl(input.path, siteUrl);
  const organization = { '@id': nodeId(ORGANIZATION_ID, siteUrl) };

  const about: JsonLdNode = {
    '@type': 'CreativeWork',
    name: input.project,
    creator: organization,
  };
  const projectUrl = input.url ?? input.repo;
  if (projectUrl !== undefined) {
    about.url = projectUrl;
  }

  const node: JsonLdNode = {
    '@type': 'Article',
    '@id': `${url}#article`,
    headline: input.headline,
    name: input.title,
    description: input.description,
    url,
    mainEntityOfPage: url,
    author: organization,
    publisher: organization,
    isPartOf: { '@id': nodeId(WEBSITE_ID, siteUrl) },
    inLanguage: 'en',
    about,
    keywords: [...input.tech],
  };

  if (input.wordCount !== undefined && input.wordCount > 0) {
    node.wordCount = input.wordCount;
  }
  return node;
}

export interface BreadcrumbItem {
  name: string;
  path: string;
}

export function buildBreadcrumbList(
  items: readonly BreadcrumbItem[],
  siteUrl: string = SITE_URL
): JsonLdNode {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path, siteUrl),
    })),
  };
}

export function buildGraph(nodes: readonly JsonLdNode[]): JsonLdNode {
  return {
    '@context': 'https://schema.org',
    '@graph': [...nodes],
  };
}

export function countWords(markdown: string): number {
  const prose = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[#*_>|~-]/g, ' ');

  return prose.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
}
