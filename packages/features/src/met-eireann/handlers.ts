import { toDate, type DateInput } from '@cteic/utils';

import { cachedJson, jsonResponse, runtimeCache, type OpenCache } from './edge-cache.ts';
import { forecastUrl, parseForecast } from './forecast.ts';
import {
  capLinks,
  currentWarnings,
  isRssFeed,
  readCap,
  readWarnings,
  WARNINGS_RSS,
  type WeatherWarning,
} from './warnings.ts';

/**
 * Fetch API request handlers for Met Éireann's forecast and warnings. Each
 * returns a function that answers with JSON, so a Cloudflare Pages Function,
 * a Worker route or any other Fetch API server can share them. Visitors'
 * IP addresses never reach Met Éireann: the handler makes the request.
 */

export type JsonHandler = () => Promise<Response>;

interface HandlerOptions {
  /** Sent to Met Éireann so it knows who is asking, such as `'example.ie https://example.ie'`. */
  userAgent: string;
  /** Lifetime of the shared copy at the edge, in seconds. */
  edgeSeconds?: number;
  /** Lifetime of each visitor's own copy, in seconds. */
  browserSeconds?: number;
  /** Cache name for the shared copy. */
  cacheKey?: string;
  /** Defaults to the runtime's `caches.open`. Without one, every request goes upstream. */
  openCache?: OpenCache;
  /** Defaults to the global `fetch`. */
  fetch?: typeof fetch;
}

export interface ForecastHandlerOptions extends HandlerOptions {
  latitude: number;
  longitude: number;
  /** The most hours to keep. Defaults to 12. */
  limit?: number;
}

export interface WarningsHandlerOptions extends HandlerOptions {
  /** The current moment, read on every request to drop warnings that have expired. */
  now: () => DateInput;
  /**
   * The most CAP files to read. Defaults to 45, which with the RSS request
   * fits Cloudflare's 50 subrequests per request on the free plan. A feed with
   * more links fails with a 502, so a warning is never silently left out.
   */
  maxWarnings?: number;
}

function headersFor(userAgent: string): Record<string, string> {
  return { 'user-agent': userAgent, accept: 'application/xml' };
}

/**
 * `GET` handler for `{ hours: ForecastHour[] }`: the next hours at one place.
 * The forecast is about 100 kB of XML, so the edge keeps one parsed copy for
 * an hour and visitors download a few hundred bytes. Answers 502 with no
 * hours when Met Éireann fails.
 */
export function createForecastHandler(options: ForecastHandlerOptions): JsonHandler {
  const load = options.fetch ?? fetch;
  const url = forecastUrl(options);
  const limit = options.limit ?? 12;
  const key =
    options.cacheKey ??
    `met-eireann-forecast-${options.latitude.toFixed(4)}-${options.longitude.toFixed(4)}-${String(limit)}`;
  async function loadForecast(): Promise<Response> {
    try {
      const upstream = await load(url, { headers: headersFor(options.userAgent) });
      if (!upstream.ok) return jsonResponse({ hours: [] }, 502, 60);
      const hours = parseForecast(await upstream.text(), limit);
      return jsonResponse({ hours }, hours.length > 0 ? 200 : 502, 60);
    } catch {
      return jsonResponse({ hours: [] }, 502, 60);
    }
  }
  return () =>
    cachedJson(
      {
        key,
        edgeSeconds: options.edgeSeconds ?? 60 * 60,
        browserSeconds: options.browserSeconds ?? 15 * 60,
        openCache: options.openCache ?? runtimeCache(),
      },
      loadForecast
    );
}

const DEFAULT_MAX_WARNINGS = 45;

/** Seconds until the earliest warning in a body expires, or Infinity when there is none. */
function secondsToFirstExpiry(body: unknown, now: number): number {
  const expiries = readWarnings(body).map((warning) => Date.parse(warning.expires));
  return expiries.length === 0 ? Infinity : (Math.min(...expiries) - now) / 1000;
}

/**
 * `GET` handler for `{ warnings: WeatherWarning[] }`: Met Éireann's current
 * warnings, soonest first. The edge refreshes them every 5 minutes, and every
 * response drops any that have expired since. A visitor's copy never outlives
 * the earliest expiry in it. If any CAP file fails or is malformed, or the
 * feed lists more than `maxWarnings`, the whole set fails with a 502, so a
 * warning is never silently missing.
 */
export function createWarningsHandler(options: WarningsHandlerOptions): JsonHandler {
  const load = options.fetch ?? fetch;
  const headers = headersFor(options.userAgent);
  const maxWarnings = options.maxWarnings ?? DEFAULT_MAX_WARNINGS;
  async function loadWarning(link: string): Promise<WeatherWarning | undefined> {
    const response = await load(link, { headers });
    if (!response.ok) throw new Error(`CAP ${String(response.status)}`);
    const outcome = readCap(await response.text());
    if (outcome.kind === 'malformed') throw new Error(`Malformed CAP ${link}`);
    return outcome.kind === 'warning' ? outcome.warning : undefined;
  }
  async function loadWarnings(): Promise<Response> {
    try {
      const rss = await load(WARNINGS_RSS, { headers });
      if (!rss.ok) return jsonResponse({ warnings: [] }, 502, 60);
      const feed = await rss.text();
      if (!isRssFeed(feed)) return jsonResponse({ warnings: [] }, 502, 60);
      const links = capLinks(feed);
      if (links.length > maxWarnings) return jsonResponse({ warnings: [] }, 502, 60);
      const parsed = await Promise.all(links.map(loadWarning));
      const warnings = parsed.filter((warning) => warning !== undefined);
      return jsonResponse({ warnings }, 200, 60);
    } catch {
      return jsonResponse({ warnings: [] }, 502, 60);
    }
  }
  return () => {
    let now: number | undefined;
    function readNow(): number {
      now ??= toDate(options.now()).getTime();
      return now;
    }
    return cachedJson(
      {
        key: options.cacheKey ?? `met-eireann-warnings-${String(maxWarnings)}`,
        edgeSeconds: options.edgeSeconds ?? 5 * 60,
        browserSeconds: options.browserSeconds ?? 5 * 60,
        openCache: options.openCache ?? runtimeCache(),
        transform: (body) => ({ warnings: currentWarnings(readWarnings(body), readNow()) }),
        browserSecondsFor: (body) => secondsToFirstExpiry(body, readNow()),
      },
      loadWarnings
    );
  };
}
