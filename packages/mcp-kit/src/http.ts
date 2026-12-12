import type { RateLimiter } from './rate-limit.ts';

export interface HttpGuardOptions {
  hosts: readonly string[] | 'any';
  origins: readonly string[] | 'any';
  maxBodyBytes: number;
  limiter?: RateLimiter;
  clientKey?: (request: Request) => string | undefined;
}

export type GuardOutcome = { ok: true; request: Request } | { ok: false; response: Response };

export async function guardRequest(
  request: Request,
  options: HttpGuardOptions
): Promise<GuardOutcome> {
  if (!isHostAllowed(request, options)) return refuse(403, 'host not allowed');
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

function isHostAllowed(request: Request, options: HttpGuardOptions): boolean {
  if (options.hosts === 'any') return true;
  const host = request.headers.get('host') ?? new URL(request.url).host;
  if (!URL.canParse(`http://${host}`)) return false;
  const { hostname } = new URL(`http://${host}`);
  return options.hosts.some((allowed) => allowed.toLowerCase() === hostname);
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
  const reader = stream.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      reader.cancel().catch(() => undefined);
      reader.releaseLock();
      return undefined;
    }
    chunks.push(value);
  }
  const body = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

function refuse(status: number, message: string): { ok: false; response: Response } {
  const body = { jsonrpc: '2.0', id: null, error: { code: -32600, message } };
  return {
    ok: false,
    response: Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } }),
  };
}
