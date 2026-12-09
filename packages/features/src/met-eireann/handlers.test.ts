import { describe, expect, it } from 'vitest';

import type { EdgeCache, OpenCache } from './edge-cache.ts';
import { CAP, forecastXml, hourXml, rssWith } from './fixtures.ts';
import { createForecastHandler, createWarningsHandler } from './handlers.ts';

const USER_AGENT = 'example.ie https://example.ie';
const HOWTH = { latitude: 53.3786, longitude: -6.0583 };
const FORECAST_URL =
  'https://openaccess.pf.api.met.ie/metno-wdb2ts/locationforecast?lat=53.3786;long=-6.0583';
const RSS_URL = 'https://www.met.ie/warningsxml/rss.xml';
const CAP_URL = 'https://cap.met.ie/a.xml';
const CAP_B_URL = 'https://cap.met.ie/b.xml';

type Answers = Record<string, () => Response>;

interface FakeUpstream {
  fetch: typeof fetch;
  /** The answers the next request reads. Replace entries to change what Met Éireann sends. */
  answers: Answers;
  headersSent: (HeadersInit | undefined)[];
}

/** A fetch that answers each URL from a table, and 404 for anything else. */
function fakeUpstream(answers: Answers): FakeUpstream {
  const upstream: FakeUpstream = {
    answers,
    headersSent: [],
    fetch: async (input, init) => {
      const url = input instanceof Request ? input.url : String(input);
      upstream.headersSent.push(init?.headers);
      const answer = upstream.answers[url];
      return Promise.resolve(answer === undefined ? new Response('', { status: 404 }) : answer());
    },
  };
  return upstream;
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

/** A cache whose every call fails, as a broken runtime cache would. */
const brokenCache: OpenCache = () => Promise.reject(new Error('cache unavailable'));

function forecastOf(time: string, symbol: string): () => Response {
  return () => new Response(forecastXml(hourXml(time, symbol, 6.3)));
}

describe('createForecastHandler', () => {
  it('answers with the parsed hours and sends the user agent upstream', async () => {
    const upstream = fakeUpstream({ [FORECAST_URL]: forecastOf('2026-12-08T12:00:00Z', 'Cloud') });
    const handler = createForecastHandler({ ...HOWTH, userAgent: USER_AGENT, ...upstream });
    const response = await handler();
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('public, max-age=900');
    expect(await response.json()).toEqual({
      hours: [{ time: '2026-12-08T12:00:00Z', condition: 'overcast', wind: 'breezy' }],
    });
    expect(upstream.headersSent[0]).toMatchObject({ 'user-agent': USER_AGENT });
  });

  it('serves the shared copy while it is fresh, even after Met Éireann changes', async () => {
    const upstream = fakeUpstream({ [FORECAST_URL]: forecastOf('2026-12-08T12:00:00Z', 'Cloud') });
    const handler = createForecastHandler({
      ...HOWTH,
      userAgent: USER_AGENT,
      openCache: memoryCache(),
      ...upstream,
    });
    await handler();
    upstream.answers[FORECAST_URL] = forecastOf('2026-12-08T12:00:00Z', 'Rain');
    expect(await (await handler()).json()).toMatchObject({ hours: [{ condition: 'overcast' }] });
  });

  it('answers 502 when Met Éireann fails, and recovers on the next request', async () => {
    const upstream = fakeUpstream({});
    const handler = createForecastHandler({
      ...HOWTH,
      userAgent: USER_AGENT,
      openCache: memoryCache(),
      ...upstream,
    });
    const failed = await handler();
    expect(failed.status).toBe(502);
    expect(failed.headers.get('cache-control')).toBe('public, max-age=60');
    expect(await failed.json()).toEqual({ hours: [] });
    upstream.answers[FORECAST_URL] = forecastOf('2026-12-08T12:00:00Z', 'Sun');
    const recovered = await handler();
    expect(recovered.status).toBe(200);
    expect(await recovered.json()).toMatchObject({ hours: [{ condition: 'clear' }] });
  });

  it('keeps a separate shared copy for each limit', async () => {
    const xml = forecastXml(
      hourXml('2026-12-08T12:00:00Z', 'Cloud', 3),
      hourXml('2026-12-08T13:00:00Z', 'Cloud', 3)
    );
    const upstream = fakeUpstream({ [FORECAST_URL]: () => new Response(xml) });
    const openCache = memoryCache();
    const base = { ...HOWTH, userAgent: USER_AGENT, openCache, ...upstream };
    await createForecastHandler({ ...base, limit: 2 })();
    const one = await createForecastHandler({ ...base, limit: 1 })();
    expect(await one.json()).toMatchObject({ hours: [{ time: '2026-12-08T12:00:00Z' }] });
  });

  it('still answers when the runtime cache fails', async () => {
    const upstream = fakeUpstream({ [FORECAST_URL]: forecastOf('2026-12-08T12:00:00Z', 'Fog') });
    const handler = createForecastHandler({
      ...HOWTH,
      userAgent: USER_AGENT,
      openCache: brokenCache,
      ...upstream,
    });
    const response = await handler();
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ hours: [{ condition: 'fog' }] });
  });
});

describe('createWarningsHandler', () => {
  function warningsFeed(...links: string[]): Answers {
    return { [RSS_URL]: () => new Response(rssWith(...links)), [CAP_URL]: () => new Response(CAP) };
  }

  const twoWarnings: Answers = {
    ...warningsFeed(CAP_URL, CAP_B_URL),
    [CAP_B_URL]: () => new Response(CAP.replace(/<identifier>[^<]*/, '<identifier>b')),
  };

  it('answers with the current warnings from the CAP files the feed links to', async () => {
    const upstream = fakeUpstream(warningsFeed(CAP_URL));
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

  it('never lets a visitor keep a warning past its expiry', async () => {
    const upstream = fakeUpstream(warningsFeed(CAP_URL));
    const handler = createWarningsHandler({
      userAgent: USER_AGENT,
      // The warning expires at 06:00, two minutes on.
      now: () => '2026-12-09T05:58:00Z',
      ...upstream,
    });
    expect((await handler()).headers.get('cache-control')).toBe('public, max-age=120');
  });

  it('drops a shared copy of a warning once it has expired', async () => {
    const upstream = fakeUpstream(warningsFeed(CAP_URL));
    let now = '2026-12-09T05:59:00Z';
    const handler = createWarningsHandler({
      userAgent: USER_AGENT,
      now: () => now,
      openCache: memoryCache(),
      ...upstream,
    });
    expect(await (await handler()).json()).toMatchObject({ warnings: [{ event: 'Small Craft' }] });
    now = '2026-12-09T06:00:00Z';
    const expired = await handler();
    expect(expired.status).toBe(200);
    expect(await expired.json()).toEqual({ warnings: [] });
  });

  const failures: [string, Answers, number][] = [
    ['one CAP file fails', warningsFeed(CAP_URL, 'https://cap.met.ie/missing.xml'), 45],
    [
      'a CAP file is malformed',
      {
        ...warningsFeed(CAP_URL),
        [CAP_URL]: () => new Response(CAP.replace(/<expires>.*<\/expires>/, '')),
      },
      45,
    ],
    [
      'a CAP file has a time that is not a date',
      {
        ...warningsFeed(CAP_URL),
        [CAP_URL]: () =>
          new Response(CAP.replace(/<expires>.*<\/expires>/, '<expires>not-a-date</expires>')),
      },
      45,
    ],
    ['the feed is an HTML error page', { [RSS_URL]: () => new Response('<html>Error</html>') }, 45],
    ['the feed lists more warnings than the limit', twoWarnings, 1],
  ];

  it('reads every warning when the feed is within the limit', async () => {
    const upstream = fakeUpstream(twoWarnings);
    const handler = createWarningsHandler({
      userAgent: USER_AGENT,
      now: () => '2026-12-08T12:00:00Z',
      maxWarnings: 2,
      ...upstream,
    });
    const response = await handler();
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ warnings: [{}, {}] });
  });

  it('answers with no warnings for a valid feed with no items', async () => {
    const upstream = fakeUpstream(warningsFeed());
    const handler = createWarningsHandler({
      userAgent: USER_AGENT,
      now: () => '2026-12-08T12:00:00Z',
      ...upstream,
    });
    const response = await handler();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ warnings: [] });
  });

  it('drops a warning that expires while the CAP files load', async () => {
    let now = '2026-12-09T05:59:59Z';
    const upstream = fakeUpstream({
      ...warningsFeed(CAP_URL),
      [CAP_URL]: () => {
        now = '2026-12-09T06:00:01Z';
        return new Response(CAP);
      },
    });
    const handler = createWarningsHandler({ userAgent: USER_AGENT, now: () => now, ...upstream });
    expect(await (await handler()).json()).toEqual({ warnings: [] });
  });

  it.each(failures)('fails the whole set with a 502 when %s', async (_label, answers, max) => {
    const upstream = fakeUpstream(answers);
    const handler = createWarningsHandler({
      userAgent: USER_AGENT,
      now: () => '2026-12-08T12:00:00Z',
      maxWarnings: max,
      ...upstream,
    });
    const response = await handler();
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ warnings: [] });
  });
});
