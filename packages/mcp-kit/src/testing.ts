import { readFileSync } from 'node:fs';

import type { SecretRegistry } from './secrets.ts';

/**
 * A transport with the shape both SDK lines accept (`start`, `send`, `close`, `onmessage`), so
 * the helpers here work with `@modelcontextprotocol/sdk` v1 and `@modelcontextprotocol/server` v2.
 */
export interface LinkedTransport {
  start: () => Promise<void>;
  send: (message: unknown) => Promise<void>;
  close: () => Promise<void>;
  onmessage?: ((message: unknown) => void) | undefined;
  onclose?: (() => void) | undefined;
  onerror?: ((error: Error) => void) | undefined;
}

export type Direction = 'client_to_server' | 'server_to_client';

export interface TranscriptEntry {
  direction: Direction;
  message: unknown;
}

/** Every JSON-RPC message that crossed a linked pair, redacted as it was recorded. */
export interface Transcript {
  readonly entries: readonly TranscriptEntry[];
  record: (direction: Direction, message: unknown) => void;
  /** One JSON line per message: commit it as evidence of what the server really said. */
  toJsonLines: () => string;
}

export function createTranscript(secrets?: SecretRegistry): Transcript {
  const entries: TranscriptEntry[] = [];
  return {
    entries,
    record: (direction, message) => {
      const text = JSON.stringify(message);
      const redacted: unknown = JSON.parse(secrets === undefined ? text : secrets.redact(text));
      entries.push({ direction, message: redacted });
    },
    toJsonLines: () => entries.map((entry) => JSON.stringify(entry)).join('\n') + '\n',
  };
}

/**
 * Two transports joined in memory. Each message is sent through `JSON.stringify` and `JSON.parse`,
 * as a real wire would, so a `bigint` or an `undefined` in a result fails here, not in production.
 */
export function createLinkedTransports(transcript?: Transcript): {
  client: LinkedTransport;
  server: LinkedTransport;
} {
  const client = createEnd();
  const server = createEnd();
  wire({ from: client, to: server, direction: 'client_to_server', transcript });
  wire({ from: server, to: client, direction: 'server_to_client', transcript });
  return { client, server };
}

function createEnd(): LinkedTransport {
  return {
    start: () => Promise.resolve(),
    send: () => Promise.reject(new Error('transport is not linked')),
    close: () => Promise.resolve(),
  };
}

interface Link {
  from: LinkedTransport;
  to: LinkedTransport;
  direction: Direction;
  transcript: Transcript | undefined;
}

function wire({ from, to, direction, transcript }: Link): void {
  let isClosed = false;
  from.send = (message) => {
    if (isClosed) return Promise.reject(new Error('transport is closed'));
    let copy: unknown;
    try {
      copy = JSON.parse(JSON.stringify(message));
    } catch (error) {
      return Promise.reject(error instanceof Error ? error : new Error('message is not JSON'));
    }
    transcript?.record(direction, copy);
    queueMicrotask(() => to.onmessage?.(copy));
    return Promise.resolve();
  };
  from.close = () => {
    if (isClosed) return Promise.resolve();
    isClosed = true;
    from.onclose?.();
    return to.close();
  };
}

/** Anything with the SDK's `connect(transport)` method: a v1 or v2 `McpServer`, `Server` or `Client`. */
export interface Connectable {
  connect: (transport: LinkedTransport) => Promise<void>;
}

/**
 * Connects a server and a client in memory and returns a function that closes both. Uses the
 * 2025-11-25 handshake, which is what the SDK's in-memory path speaks.
 */
export async function connectInMemory(options: {
  server: Connectable;
  client: Connectable;
  transcript?: Transcript;
}): Promise<() => Promise<void>> {
  const pair = createLinkedTransports(options.transcript);
  await options.server.connect(pair.server);
  await options.client.connect(pair.client);
  return () => pair.client.close();
}

/** Throws, naming each secret found in any known encoding. The message never contains the value. */
export function assertNoSecrets(text: string, secrets: SecretRegistry, label = 'text'): void {
  const found = secrets.findIn(text);
  if (found.length > 0) throw new Error(`${label} contains secrets: ${found.join(', ')}`);
}

export function assertFileHasNoSecrets(path: string, secrets: SecretRegistry): void {
  assertNoSecrets(readFileSync(path, 'utf8'), secrets, path);
}
