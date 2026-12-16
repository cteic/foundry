import { mkdtemp, readdir, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { parseInboxItem, SNAPSHOT_SCHEMA, toSlug, writeInboxItem } from './inbox.ts';

const snapshot = { schema: SNAPSHOT_SCHEMA, root: { name: 'Sign in' } };

describe('toSlug', () => {
  it.each([
    ['Sign in / Mobile', 'sign-in-mobile'],
    ['Éirí hero', 'eiri-hero'],
    ['../../etc/passwd', 'etc-passwd'],
    ['   ', 'frame'],
    ['🙂', 'frame'],
  ])('turns %j into %j', (name, slug) => {
    expect(toSlug(name)).toBe(slug);
  });

  it('caps the length', () => {
    expect(toSlug('a'.repeat(200))).toHaveLength(80);
  });
});

describe('parseInboxItem', () => {
  it('accepts a named snapshot', () => {
    expect(parseInboxItem({ name: 'Sign in', snapshot })).toEqual({ name: 'Sign in', snapshot });
  });

  it.each([
    ['a string', 'hello'],
    ['no name', { snapshot }],
    ['a blank name', { name: ' ', snapshot }],
    ['another schema', { name: 'x', snapshot: { schema: 'other' } }],
    ['a png that is not base64', { name: 'x', snapshot, png: '<script>' }],
  ])('refuses %s', (_label, body) => {
    expect(typeof parseInboxItem(body)).toBe('string');
  });
});

describe('writeInboxItem', () => {
  it('writes the snapshot and picture inside the inbox only', async () => {
    const inbox = join(await mkdtemp(join(tmpdir(), 'inbox-')), 'design', 'inbox');
    const png = Buffer.from('not really a png').toString('base64');
    const written = await writeInboxItem(inbox, { name: '../Sign in', snapshot, png });
    expect(written).toEqual([join(inbox, 'sign-in.json'), join(inbox, 'sign-in.png')]);
    expect(await readdir(inbox)).toEqual(['sign-in.json', 'sign-in.png']);
    expect(JSON.parse(await readFile(join(inbox, 'sign-in.json'), 'utf8'))).toEqual(snapshot);
  });
});
