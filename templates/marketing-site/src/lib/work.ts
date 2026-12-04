import { z } from 'astro/zod';

export const workSchema = z.object({
  title: z.string(),
  project: z.string(),
  role: z.string(),
  period: z.string(),
  stat: z.string().optional(),
  headline: z.string(),
  subtitle: z.string().optional(),
  notice: z.string().optional(),
  url: z.string().url().optional(),
  cta: z.string().optional(),
  repo: z.string().url().optional(),
  tech: z.array(z.string()).min(1),
  order: z.number(),
  outcomeText: z.string().optional(),
  outcomeStats: z.array(z.object({ number: z.string(), label: z.string() })).optional(),
  featured: z.boolean().default(false),
  draft: z.boolean().default(false),
});

export type WorkData = z.infer<typeof workSchema>;

interface WorkEntryLike {
  id: string;
  data: WorkData;
}

export function publishedWork<T extends WorkEntryLike>(entries: readonly T[]): T[] {
  return entries
    .filter((entry) => !entry.data.draft)
    .sort((a, b) => a.data.order - b.data.order || a.id.localeCompare(b.id));
}

export function splitFeatured<T extends WorkEntryLike>(
  entries: readonly T[]
): { featured: T | undefined; rest: T[] } {
  const featured = entries.find((entry) => entry.data.featured);
  return { featured, rest: entries.filter((entry) => entry !== featured) };
}

export function workPath(id: string): string {
  return `/work/${id}/`;
}
