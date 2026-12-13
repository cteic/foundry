import { describe, expect, it } from 'vitest';

import { SecretRegistry } from './secrets.ts';
import { createLinkedTransports, createTranscript } from './testing.ts';

describe('createLinkedTransports', () => {
  it('delivers a copy, as a wire would, and records it redacted', async () => {
    const secrets = new SecretRegistry();
    secrets.add('token', 'tok_abcdefgh123');
    const transcript = createTranscript(secrets);
    const pair = createLinkedTransports(transcript);
    const received: unknown[] = [];
    pair.server.onmessage = (message) => received.push(message);
    const message = {
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { token: 'tok_abcdefgh123' },
    };

    await pair.client.send(message);
    await Promise.resolve();

    expect(received).toEqual([message]);
    expect(received[0]).not.toBe(message);
    expect(transcript.toJsonLines()).toBe(
      '{"direction":"client_to_server","message":{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"token":"[redacted:token]"}}}\n'
    );
  });

  it('delivers and records a message whose number holds a secret', async () => {
    const secrets = new SecretRegistry();
    secrets.add('pin', '12345678');
    const transcript = createTranscript(secrets);
    const pair = createLinkedTransports(transcript);
    const received: unknown[] = [];
    pair.server.onmessage = (message) => received.push(message);

    await pair.client.send({ jsonrpc: '2.0', id: 12345678 });
    await Promise.resolve();

    expect(received).toEqual([{ jsonrpc: '2.0', id: 12345678 }]);
    expect(transcript.entries).toEqual([
      { direction: 'client_to_server', message: { jsonrpc: '2.0', id: '[redacted:pin]' } },
    ]);
  });

  it('fails on a value JSON cannot carry, such as a bigint', async () => {
    const pair = createLinkedTransports();

    await expect(pair.server.send({ result: { amount: 1n } })).rejects.toThrow(TypeError);
  });

  it('closes both ends', async () => {
    const pair = createLinkedTransports();
    const closed: string[] = [];
    pair.client.onclose = () => closed.push('client');
    pair.server.onclose = () => closed.push('server');

    await pair.client.close();

    expect(closed).toEqual(['client', 'server']);
    await expect(pair.client.send({})).rejects.toThrow(/closed/);
  });

  it('closes the peer even when an onclose callback throws', async () => {
    const pair = createLinkedTransports();
    const closed: string[] = [];
    pair.client.onclose = () => {
      throw new Error('listener failed');
    };
    pair.server.onclose = () => closed.push('server');

    await expect(pair.client.close()).rejects.toThrow('listener failed');

    expect(closed).toEqual(['server']);
    await expect(pair.server.send({})).rejects.toThrow(/closed/);
  });
});
