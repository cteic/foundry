import { readFileSync } from 'node:fs';

import type { SecretRegistry } from './secrets.ts';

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

export interface Transcript {
  readonly entries: readonly TranscriptEntry[];
  record: (direction: Direction, message: unknown) => void;
  toJsonLines: () => string;
}

export function createTranscript(secrets?: SecretRegistry): Transcript {
  const entries: TranscriptEntry[] = [];
  return {
    entries,
    record: (direction, message) => {
      const copy: unknown = JSON.parse(JSON.stringify(message));
      entries.push({
        direction,
        message: secrets === undefined ? copy : secrets.redactValue(copy),
      });
    },
    toJsonLines: () => entries.map((entry) => JSON.stringify(entry)).join('\n') + '\n',
  };
}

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
  from.close = async () => {
    if (isClosed) return;
    isClosed = true;
    try {
      from.onclose?.();
    } finally {
      await to.close();
    }
  };
}

export interface Connectable {
  connect: (transport: LinkedTransport) => Promise<void>;
}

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

export function assertNoSecrets(text: string, secrets: SecretRegistry, label = 'text'): void {
  const found = secrets.findIn(text);
  if (found.length > 0) throw new Error(`${label} contains secrets: ${found.join(', ')}`);
}

export function assertFileHasNoSecrets(path: string, secrets: SecretRegistry): void {
  assertNoSecrets(readFileSync(path, 'utf8'), secrets, path);
}
