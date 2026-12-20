import { setTimeout as delay } from 'node:timers/promises';
import { describe, expect, it } from 'vitest';

import { corsHeaders, guardRequest, type HttpGuardOptions } from './http.ts';
import { createFixedWindowLimiter } from './rate-limit.ts';

const options: HttpGuardOptions = {
  hosts: ['mcp.example'],
  origins: ['https://app.example'],
  maxBodyBytes: 64,
};

function post(
  body: string | ReadableStream<Uint8Array>,
  headers: Record<string, string> = {}
): Request {
  return new Request('https://mcp.example/mcp', { method: 'POST', body, headers, duplex: 'half' });
}

describe('guardRequest', () => {
  it('passes a native client with no Origin, with its body still readable', async () => {
    const outcome = await guardRequest(post('{"jsonrpc":"2.0"}'), options);

    expect(outcome.ok).toBe(true);
    expect(outcome.ok && (await outcome.request.text())).toBe('{"jsonrpc":"2.0"}');
  });

  it('refuses an origin it does not know with 403', async () => {
    const outcome = await guardRequest(post('{}', { origin: 'https://evil.example' }), options);

    expect(outcome.ok || outcome.response.status).toBe(403);
  });

  it('refuses a Host it does not know, even with no Origin', async () => {
    const rebound = new Request('http://127.0.0.1:3000/mcp', {
      headers: { host: 'attacker.example:3000' },
    });
    const local: HttpGuardOptions = { ...options, hosts: ['localhost', '127.0.0.1'] };

    const outcome = await guardRequest(rebound, local);

    expect(outcome.ok || outcome.response.status).toBe(403);
  });

  it('passes a Host on the allow-list, whatever its port', async () => {
    const request = new Request('http://localhost:3000/mcp', {
      headers: { host: 'LOCALHOST:3000' },
    });
    const local: HttpGuardOptions = { ...options, hosts: ['localhost', '127.0.0.1'] };

    const outcome = await guardRequest(request, local);

    expect(outcome.ok).toBe(true);
  });

  it('refuses an oversized clone without waiting for its unread twin', async () => {
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        controller.enqueue(new Uint8Array(40));
      },
    });
    const original = post(stream);
    const clone = original.clone();

    const outcome = await Promise.race([
      guardRequest(clone, options),
      delay(1_000).then(() => 'still waiting'),
    ]);

    expect(typeof outcome === 'object' && (outcome.ok || outcome.response.status)).toBe(413);
    await original.body?.cancel();
  });

  it('refuses a body over the cap even without Content-Length', async () => {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array(40));
        controller.enqueue(new Uint8Array(40));
        controller.close();
      },
    });

    const outcome = await guardRequest(post(stream), options);

    expect(outcome.ok || outcome.response.status).toBe(413);
  });

  it('rate limits per caller and fails closed for a caller it cannot identify', async () => {
    const limited: HttpGuardOptions = {
      ...options,
      limiter: createFixedWindowLimiter({ limit: 1, windowMs: 60_000, clock: () => 0 }),
      clientKey: (request) => request.headers.get('x-client') ?? undefined,
    };

    const first = await guardRequest(post('{}', { 'x-client': 'a' }), limited);
    const second = await guardRequest(post('{}', { 'x-client': 'a' }), limited);
    const anonymous = await guardRequest(post('{}'), limited);

    expect(first.ok).toBe(true);
    expect(second.ok || second.response.headers.get('retry-after')).toBe('60');
    expect(anonymous.ok || anonymous.response.status).toBe(429);
  });

  it('answers a preflight from an allowed origin', async () => {
    const preflight = new Request('https://mcp.example/mcp', {
      method: 'OPTIONS',
      headers: { origin: 'https://app.example' },
    });

    const outcome = await guardRequest(preflight, options);

    expect(outcome.ok || outcome.response.status).toBe(204);
    expect(outcome.ok || outcome.response.headers.get('access-control-allow-origin')).toBe(
      'https://app.example'
    );
  });
});

describe('corsHeaders', () => {
  it('uses a wildcard only for a server declared public', () => {
    const request = post('{}', { origin: 'https://anyone.example' });

    expect(
      corsHeaders(request, { ...options, origins: 'any' })['Access-Control-Allow-Origin']
    ).toBe('*');
    expect(corsHeaders(request, options)).toEqual({});
  });
});

describe('createFixedWindowLimiter', () => {
  it('stays fast with many live callers and keeps each count', () => {
    const limiter = createFixedWindowLimiter({ limit: 1, windowMs: 60_000, clock: () => 0 });
    const started = performance.now();

    for (let index = 0; index < 40_000; index += 1) limiter.take(`caller-${String(index)}`);

    expect(performance.now() - started).toBeLessThan(1_000);
    expect(limiter.take('caller-0').isAllowed).toBe(false);
  });

  it('starts a new window for a caller once the old one ends', () => {
    let now = 0;
    const limiter = createFixedWindowLimiter({ limit: 1, windowMs: 1_000, clock: () => now });
    limiter.take('a');
    limiter.take('b');
    now = 1_000;

    expect(limiter.take('a').isAllowed).toBe(true);
    expect(limiter.take('a').isAllowed).toBe(false);
    expect(limiter.take('b').isAllowed).toBe(true);
  });
});
