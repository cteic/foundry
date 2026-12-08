/**
 * A JSON response with a cache lifetime, and one shared copy per key kept in
 * the runtime's Cache API, so every visitor shares one upstream request.
 */

/** The parts of the Cache API the handlers use. Cloudflare Workers and browsers provide it. */
export interface EdgeCache {
  match: (request: Request) => Promise<Response | undefined>;
  put: (request: Request, response: Response) => Promise<void>;
}

export type OpenCache = (name: string) => Promise<EdgeCache>;

export function jsonResponse(body: unknown, status: number, maxAgeSeconds: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': `public, max-age=${String(maxAgeSeconds)}`,
    },
  });
}

/** The runtime's own `caches.open`, or undefined where there is no Cache API, such as Node. */
export function runtimeCache(): OpenCache | undefined {
  if (!('caches' in globalThis)) return undefined;
  return (name) => globalThis.caches.open(name);
}

export interface CachedJsonOptions {
  /** Cache name and key: one entry per key. */
  key: string;
  /** Lifetime of the shared copy at the edge. */
  edgeSeconds: number;
  /** Lifetime of each visitor's own copy. */
  browserSeconds: number;
  /** Where to keep the shared copy. Leave it out to load on every request. */
  openCache?: OpenCache | undefined;
  /** Runs on every response body, cached or fresh, before it is sent. */
  transform?: (body: unknown) => unknown;
}

/** A failed load is cached by the browser for this long, so it retries soon. */
const FAILURE_SECONDS = 60;

/**
 * Serves `load`'s JSON body from the shared cache, calling `load` only when the
 * cached copy has expired. A failed load (status not ok) is passed on, not cached.
 */
export async function cachedJson(
  options: CachedJsonOptions,
  load: () => Promise<Response>
): Promise<Response> {
  const cache = await options.openCache?.(options.key);
  const request = new Request(`https://cache.internal/${encodeURIComponent(options.key)}`);
  const cached = await cache?.match(request);
  const response = cached ?? (await load());
  if (cache !== undefined && cached === undefined && response.ok) {
    const stored = new Response(response.clone().body, response);
    stored.headers.set('cache-control', `public, max-age=${String(options.edgeSeconds)}`);
    await cache.put(request, stored);
  }
  const body: unknown = await response.json();
  const sent = options.transform === undefined ? body : options.transform(body);
  const maxAge = response.ok ? options.browserSeconds : FAILURE_SECONDS;
  return jsonResponse(sent, response.status, maxAge);
}
