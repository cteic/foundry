import { describe, expect, it } from 'vitest';

import { corsHeaders, guardRequest, type HttpGuardOptions } from './http.ts';
import { createFixedWindowLimiter } from './rate-limit.ts';

const options: HttpGuardOptions = { origins: ['https://app.example'], maxBodyBytes: 64 };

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
