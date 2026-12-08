import { describe, expect, it } from 'vitest';

import type { EdgeCache, OpenCache } from './edge-cache.ts';
import { CAP, forecastXml, hourXml, rssWith } from './fixtures.ts';
import { createForecastHandler, createWarningsHandler } from './handlers.ts';

const USER_AGENT = 'example.ie https://example.ie';
const HOWTH = { latitude: 53.3786, longitude: -6.0583 };

interface FakeFetch {
  fetch: typeof fetch;
  calls: { url: string; headers: HeadersInit | undefined }[];
}

/** A fetch that answers each URL from a table, and 404 for anything else. */
function fakeFetch(answers: Record<string, () => Response>): FakeFetch {
  const calls: FakeFetch['calls'] = [];
  async function fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
    const url = input instanceof Request ? input.url : String(input);
    calls.push({ url, headers: init?.headers });
    const answer = answers[url];
    return Promise.resolve(answer === undefined ? new Response('', { status: 404 }) : answer());
  }
  return { fetch, calls };
}

/** A Cache API stand-in that keeps entries in memory. */
function memoryCache(): OpenCache {
  const caches = new Map<string, Map<string, Response>>();
  return (name) => {
    const entries = caches.get(name) ?? new Map<string, Response>();
    caches.set(name, entries);
    const cache: EdgeCache = {
      match: (request) => Promise.resolve(entries.get(request.url)?.clone()),
      put: async (request, response) => {
        entries.set(request.url, response);
        return Promise.resolve();
      },
    };
    return Promise.resolve(cache);
  };
}

const FORECAST_URL =
  'https://openaccess.pf.api.met.ie/metno-wdb2ts/locationforecast?lat=53.3786;long=-6.0583';

describe('createForecastHandler', () => {
  const xml = forecastXml(hourXml('2026-12-08T12:00:00Z', 'Cloud', 6.3));

  it('answers with the parsed hours and sends the user agent upstream', async () => {
    const upstream = fakeFetch({ [FORECAST_URL]: () => new Response(xml) });
    const handler = createForecastHandler({ ...HOWTH, userAgent: USER_AGENT, ...upstream });
    const response = await handler();
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('public, max-age=900');
    expect(await response.json()).toEqual({
      hours: [{ time: '2026-12-08T12:00:00Z', condition: 'overcast', wind: 'breezy' }],
    });
    expect(upstream.calls[0]?.headers).toMatchObject({ 'user-agent': USER_AGENT });
  });

  it('asks Met Éireann once while the shared copy is fresh', async () => {
    const upstream = fakeFetch({ [FORECAST_URL]: () => new Response(xml) });
    const openCache = memoryCache();
    const handler = createForecastHandler({
      ...HOWTH,
      userAgent: USER_AGENT,
      openCache,
      ...upstream,
    });
    await handler();
    const second = await handler();
    expect(upstream.calls).toHaveLength(1);
    expect(await second.json()).toMatchObject({ hours: [{ condition: 'overcast' }] });
  });

  it('answers 502 with no hours, uncached, when Met Éireann fails', async () => {
    const upstream = fakeFetch({});
    const openCache = memoryCache();
    const handler = createForecastHandler({
      ...HOWTH,
      userAgent: USER_AGENT,
      openCache,
      ...upstream,
    });
    const response = await handler();
    expect(response.status).toBe(502);
    expect(response.headers.get('cache-control')).toBe('public, max-age=60');
    expect(await response.json()).toEqual({ hours: [] });
    await handler();
    expect(upstream.calls).toHaveLength(2);
  });
});

describe('createWarningsHandler', () => {
  const CAP_URL = 'https://cap.met.ie/a.xml';
  const RSS_URL = 'https://www.met.ie/warningsxml/rss.xml';

  it('answers with the current warnings from the CAP files the feed links to', async () => {
    const upstream = fakeFetch({
      [RSS_URL]: () => new Response(rssWith(CAP_URL)),
      [CAP_URL]: () => new Response(CAP),
    });
    const handler = createWarningsHandler({
      userAgent: USER_AGENT,
      now: () => '2026-12-08T12:00:00Z',
      ...upstream,
    });
    const response = await handler();
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      warnings: [{ event: 'Small Craft', level: 'yellow' }],
    });
  });

  it('drops a cached warning once it has expired', async () => {
    const upstream = fakeFetch({
      [RSS_URL]: () => new Response(rssWith(CAP_URL)),
      [CAP_URL]: () => new Response(CAP),
    });
    let now = '2026-12-09T05:59:00Z';
    const handler = createWarningsHandler({
      userAgent: USER_AGENT,
      now: () => now,
      openCache: memoryCache(),
      ...upstream,
    });
    expect(await (await handler()).json()).toMatchObject({ warnings: [{ event: 'Small Craft' }] });
    now = '2026-12-09T06:00:00Z';
    expect(await (await handler()).json()).toEqual({ warnings: [] });
    expect(upstream.calls).toHaveLength(2);
  });

  it('fails the whole set with a 502 when one CAP file fails', async () => {
    const upstream = fakeFetch({
      [RSS_URL]: () => new Response(rssWith(CAP_URL, 'https://cap.met.ie/missing.xml')),
      [CAP_URL]: () => new Response(CAP),
    });
    const handler = createWarningsHandler({
      userAgent: USER_AGENT,
      now: () => '2026-12-08T12:00:00Z',
      ...upstream,
    });
    const response = await handler();
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ warnings: [] });
  });
});
