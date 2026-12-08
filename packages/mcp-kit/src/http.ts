import type { RateLimiter } from './rate-limit.ts';

export interface HttpGuardOptions {
  /**
   * Origins allowed to call from a browser. `any` is only for a server with public,
   * unauthenticated, read-only data that reads no cookie or credential: a wildcard then grants a
   * page nothing it could not fetch itself. A request with no `Origin` header (a native client)
   * is always let through to authorization.
   */
  origins: readonly string[] | 'any';
  /** The largest request body accepted, in bytes. A tool call is rarely over a few KiB. */
  maxBodyBytes: number;
  limiter?: RateLimiter;
  /** Who a request counts against. `undefined` refuses the request: unidentified fails closed. */
  clientKey?: (request: Request) => string | undefined;
}

export type GuardOutcome = { ok: true; request: Request } | { ok: false; response: Response };

/**
 * The transport checks that come before the MCP handler on a Streamable HTTP endpoint: origin
 * (DNS rebinding and cross-site calls), rate limit, then body size, read with a cap so a body
 * without `Content-Length` cannot exhaust memory. A passing request comes back with its body
 * buffered, ready for the SDK handler.
 */
export async function guardRequest(
  request: Request,
  options: HttpGuardOptions
): Promise<GuardOutcome> {
  if (!isOriginAllowed(request, options)) return refuse(403, 'origin not allowed');
  if (request.method === 'OPTIONS') return { ok: false, response: preflight(request, options) };
  const limited = checkRate(request, options);
  if (limited !== undefined) return { ok: false, response: limited };
  const declared = Number(request.headers.get('content-length') ?? '0');
  if (declared > options.maxBodyBytes) return refuse(413, 'request body too large');
  if (request.body === null) return { ok: true, request };
  const body = await readCapped(request.body, options.maxBodyBytes);
  if (body === undefined) return refuse(413, 'request body too large');
  return { ok: true, request: new Request(request, { body }) };
}

/** CORS headers for a response to an allowed origin. Empty for a request without `Origin`. */
export function corsHeaders(request: Request, options: HttpGuardOptions): Record<string, string> {
  const origin = request.headers.get('origin');
  if (origin === null || !isOriginAllowed(request, options)) return {};
  return {
    'Access-Control-Allow-Origin': options.origins === 'any' ? '*' : origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers':
      'Content-Type, Authorization, MCP-Protocol-Version, Mcp-Method, Mcp-Name',
    'Access-Control-Max-Age': '600',
    ...(options.origins === 'any' ? {} : { Vary: 'Origin' }),
  };
}

function isOriginAllowed(request: Request, options: HttpGuardOptions): boolean {
  const origin = request.headers.get('origin');
  return origin === null || options.origins === 'any' || options.origins.includes(origin);
}

function preflight(request: Request, options: HttpGuardOptions): Response {
  return new Response(null, { status: 204, headers: corsHeaders(request, options) });
}

function checkRate(request: Request, options: HttpGuardOptions): Response | undefined {
  if (options.limiter === undefined) return undefined;
  const key = options.clientKey?.(request);
  if (key === undefined) return refuse(429, 'caller could not be identified').response;
  const decision = options.limiter.take(key);
  if (decision.isAllowed) return undefined;
  const response = refuse(429, 'rate limit exceeded').response;
  response.headers.set('Retry-After', String(decision.retryAfterSeconds));
  return response;
}

async function readCapped(
  stream: ReadableStream<Uint8Array>,
  maxBytes: number
): Promise<Uint8Array | undefined> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of stream) {
    size += chunk.byteLength;
    if (size > maxBytes) return undefined;
    chunks.push(chunk);
  }
  const body = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

/** A transport refusal: the real HTTP status, with a JSON-RPC error body a client can read. */
function refuse(status: number, message: string): { ok: false; response: Response } {
  const body = { jsonrpc: '2.0', id: null, error: { code: -32600, message } };
  return {
    ok: false,
    response: Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } }),
  };
}
