import { randomInt } from 'node:crypto';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';

import type { Bundle } from './bundle.ts';
import { parseInboxItem, writeInboxItem } from './inbox.ts';

export const DEFAULT_PORT = 4719;
const MAX_BODY = 20 * 1024 * 1024;
const MAX_BAD_CODES = 20;
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export interface BridgeOptions {
  bundle: Bundle;
  inboxDir: string;
  /** The pairing code the plugin must send. */
  code: string;
}

/** A pairing code without look-alike characters, so it is easy to type into the plugin. */
export function createPairingCode(length = 8): string {
  return Array.from({ length }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('');
}

function send(response: ServerResponse, status: number, body: unknown) {
  response.writeHead(status, {
    'content-type': 'application/json',
    // A Figma plugin's window has an opaque origin. The pairing code, not the origin, is the guard.
    'access-control-allow-origin': '*',
    'access-control-allow-headers': 'content-type, x-bridge-code',
    'access-control-allow-methods': 'GET, POST, OPTIONS',
  });
  response.end(JSON.stringify(body));
}

async function readBody(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk));
    size += buffer.length;
    if (size > MAX_BODY) {
      throw new RangeError('Body is over 20 MB');
    }
    chunks.push(buffer);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

async function receive(request: IncomingMessage, response: ServerResponse, inboxDir: string) {
  try {
    const item = parseInboxItem(await readBody(request));
    if (typeof item === 'string') {
      send(response, 400, { error: item });
      return;
    }
    send(response, 201, { written: await writeInboxItem(inboxDir, item) });
  } catch (error) {
    const status = error instanceof RangeError ? 413 : 400;
    send(response, status, { error: error instanceof Error ? error.message : 'Bad request' });
  }
}

/**
 * The local end of the Figma loop. GET /bundle hands the plugin Foundry's tokens and component
 * specs; POST /inbox writes a frame's snapshot into the product repo. Both need the pairing code.
 * After 20 wrong codes it refuses every request until restarted, so a web page cannot guess it.
 */
export function createBridgeServer({ bundle, inboxDir, code }: BridgeOptions): Server {
  let badCodes = 0;
  return createServer((request, response) => {
    const path = new URL(request.url ?? '/', 'http://localhost').pathname;
    if (request.method === 'OPTIONS') {
      send(response, 204, null);
      return;
    }
    if (path === '/health') {
      send(response, 200, { ok: true });
      return;
    }
    if (badCodes >= MAX_BAD_CODES || request.headers['x-bridge-code'] !== code) {
      badCodes += 1;
      send(response, 401, { error: 'Wrong or missing pairing code' });
      return;
    }
    if (request.method === 'GET' && path === '/bundle') {
      send(response, 200, bundle);
      return;
    }
    if (request.method === 'POST' && path === '/inbox') {
      void receive(request, response, inboxDir);
      return;
    }
    send(response, 404, { error: 'Not found' });
  });
}
