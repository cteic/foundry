import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { isRecord, SNAPSHOT_SCHEMA } from './schema.ts';

export { isRecord, SNAPSHOT_SCHEMA };
const MAX_NAME = 80;
const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/;

/** What the plugin posts: a frame's snapshot and, when exported, its picture. */
export interface InboxItem {
  name: string;
  snapshot: Readonly<Record<string, unknown>>;
  png?: string | undefined;
}

/** A frame name as a safe file name: lower case, dashes, no path parts. */
export function toSlug(name: string): string {
  const slug = name
    .normalize('NFKD')
    .replaceAll(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replaceAll(/^-+|-+$/g, '')
    .slice(0, MAX_NAME)
    .replace(/-+$/, '');
  return slug === '' ? 'frame' : slug;
}

function isPng(value: unknown): value is string | undefined {
  return value === undefined || (typeof value === 'string' && BASE64.test(value));
}

/** Checks a posted body. Returns the item, or the reason it was refused. */
export function parseInboxItem(body: unknown): InboxItem | string {
  if (!isRecord(body)) {
    return 'Body must be a JSON object';
  }
  const { name, snapshot, png } = body;
  if (typeof name !== 'string' || name.trim() === '') {
    return 'name must be a non-empty string';
  }
  if (!isRecord(snapshot) || snapshot.schema !== SNAPSHOT_SCHEMA) {
    return `snapshot must be an object with schema "${SNAPSHOT_SCHEMA}"`;
  }
  if (!isPng(png)) {
    return 'png must be base64';
  }
  return { name, snapshot, png };
}

/** Writes `<slug>.json`, and `<slug>.png` when there is a picture. Returns the paths written. */
export async function writeInboxItem(inboxDir: string, item: InboxItem): Promise<string[]> {
  await mkdir(inboxDir, { recursive: true });
  const slug = toSlug(item.name);
  const jsonPath = join(inboxDir, `${slug}.json`);
  await writeFile(jsonPath, `${JSON.stringify(item.snapshot, null, 2)}\n`);
  if (item.png === undefined || item.png === '') {
    return [jsonPath];
  }
  const pngPath = join(inboxDir, `${slug}.png`);
  await writeFile(pngPath, Buffer.from(item.png, 'base64'));
  return [jsonPath, pngPath];
}
