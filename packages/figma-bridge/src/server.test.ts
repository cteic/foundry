import { mkdtemp, readdir } from 'node:fs/promises';
import type { Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { buildBundle } from './bundle.ts';
import { SNAPSHOT_SCHEMA } from './inbox.ts';
import { createBridgeServer, createPairingCode } from './server.ts';

const CODE = 'TESTCODE';
let server: Server;
let base: string;
let inboxDir: string;

beforeEach(async () => {
  inboxDir = join(await mkdtemp(join(tmpdir(), 'bridge-')), 'inbox');
  server = createBridgeServer({ bundle: buildBundle(), inboxDir, code: CODE });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const port = typeof address === 'object' && address !== null ? address.port : 0;
  base = `http://127.0.0.1:${String(port)}`;
});

afterEach(async () => {
  await new Promise((resolve) => server.close(resolve));
});

function call(path: string, init: RequestInit = {}) {
  return fetch(`${base}${path}`, init);
}

describe('bridge server', () => {
  it('answers health without a code', async () => {
    expect((await call('/health')).status).toBe(200);
  });

  it('refuses the bundle without the pairing code', async () => {
    const response = await call('/bundle', { headers: { 'x-bridge-code': 'WRONG' } });
    expect(response.status).toBe(401);
  });

  it('serves the bundle to a paired plugin, readable from any origin', async () => {
    const response = await call('/bundle', { headers: { 'x-bridge-code': CODE } });
    expect(response.status).toBe(200);
    expect(response.headers.get('access-control-allow-origin')).toBe('*');
    const body: unknown = await response.json();
    expect(body).toMatchObject({ schema: 'cteic.figma-bundle/1' });
  });

  it('writes a posted frame into the inbox', async () => {
    const response = await call('/inbox', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-bridge-code': CODE },
      body: JSON.stringify({ name: 'Home', snapshot: { schema: SNAPSHOT_SCHEMA } }),
    });
    expect(response.status).toBe(201);
    expect(await readdir(inboxDir)).toEqual(['home.json']);
  });

  it('rejects a body that is not JSON', async () => {
    const response = await call('/inbox', {
      method: 'POST',
      headers: { 'x-bridge-code': CODE },
      body: 'not json',
    });
    expect(response.status).toBe(400);
  });

  it('locks after 20 wrong codes, even for the right one', async () => {
    for (let attempt = 0; attempt < 20; attempt += 1) {
      await call('/bundle', { headers: { 'x-bridge-code': `GUESS${String(attempt)}` } });
    }
    const response = await call('/bundle', { headers: { 'x-bridge-code': CODE } });
    expect(response.status).toBe(401);
  });
});

describe('createPairingCode', () => {
  it('uses no look-alike characters', () => {
    expect(createPairingCode()).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
  });
});
