import { toDate, type DateInput } from '@cteic/utils';

import { isRecord } from './guards.ts';

/**
 * Met Éireann's point forecast, reduced to what a scene can draw: one sky
 * condition and one wind level per hour. The parser reads the metno-wdb2ts
 * XML with regular expressions, not DOMParser, so it runs in Workers, Node
 * and React Native.
 */

export const SKY_CONDITIONS = ['clear', 'partly', 'overcast', 'rain', 'fog'] as const;
export type SkyCondition = (typeof SKY_CONDITIONS)[number];

export const WIND_LEVELS = ['calm', 'breezy', 'windy'] as const;
export type WindLevel = (typeof WIND_LEVELS)[number];

export interface ForecastHour {
  /** ISO start of the forecast hour, as Met Éireann sent it. */
  time: string;
  condition: SkyCondition;
  wind: WindLevel;
}

const HOUR_MS = 3_600_000;
const FORECAST_ENDPOINT = 'https://openaccess.pf.api.met.ie/metno-wdb2ts/locationforecast';

/**
 * The point forecast URL for a place, such as
 * `https://openaccess.pf.api.met.ie/metno-wdb2ts/locationforecast?lat=53.3786;long=-6.0583`.
 */
export function forecastUrl(location: { latitude: number; longitude: number }): string {
  const lat = location.latitude.toFixed(4);
  const long = location.longitude.toFixed(4);
  return `${FORECAST_ENDPOINT}?lat=${lat};long=${long}`;
}

/**
 * Met Éireann symbol ids, such as `LightRainSun` or `Dark_PartlyCloud`,
 * reduced to what a scene can draw.
 */
export function conditionFromSymbol(symbol: string): SkyCondition {
  const id = symbol.toLowerCase().replace(/^dark_/, '');
  if (/rain|drizzle|sleet|snow|thunder/.test(id)) return 'rain';
  if (id.includes('fog')) return 'fog';
  if (id === 'cloud') return 'overcast';
  if (id.includes('cloud')) return 'partly';
  return 'clear';
}

/** Wind speed in metres per second: under 5 is calm, 10 and over is windy. */
export function windFromSpeed(metresPerSecond: number): WindLevel {
  if (metresPerSecond < 5) return 'calm';
  if (metresPerSecond < 10) return 'breezy';
  return 'windy';
}

const TIME_BLOCK = /<time datatype="forecast" from="([^"]+)" to="([^"]+)">([\s\S]*?)<\/time>/g;
const WIND_SPEED = /<windSpeed [^>]*mps="([\d.]+)"/;
const SYMBOL = /<symbol id="([^"]+)"/;

/**
 * The hourly entries of a point forecast, earliest first, at most `limit`.
 * Each hour pairs its symbol with the wind at its start, or at its end for the
 * current hour, whose start Met Éireann no longer lists. An hour with neither
 * is skipped, and so are the longer intervals later in the forecast.
 */
interface ForecastBlocks {
  /** Wind speed in metres per second at each listed instant. */
  windAt: Map<string, number>;
  /** The symbol for each one-hour interval, keyed by its start. */
  symbolFrom: Map<string, { symbol: string; to: string }>;
}

/** Files one `<time>` block: an instant carries the wind, a one-hour interval the symbol. */
function addBlock(blocks: ForecastBlocks, block: RegExpExecArray): void {
  const [, from = '', to = '', body = ''] = block;
  if (from === to) {
    const speed = WIND_SPEED.exec(body)?.[1];
    if (speed !== undefined) blocks.windAt.set(from, Number(speed));
    return;
  }
  if (Date.parse(to) - Date.parse(from) !== HOUR_MS) return;
  const symbol = SYMBOL.exec(body)?.[1];
  if (symbol !== undefined) blocks.symbolFrom.set(from, { symbol, to });
}

function readBlocks(xml: string): ForecastBlocks {
  const blocks: ForecastBlocks = { windAt: new Map(), symbolFrom: new Map() };
  for (const block of xml.matchAll(TIME_BLOCK)) addBlock(blocks, block);
  return blocks;
}

export function parseForecast(xml: string, limit = 12): ForecastHour[] {
  const { windAt, symbolFrom } = readBlocks(xml);
  const hours: ForecastHour[] = [];
  for (const [time, { symbol, to }] of symbolFrom) {
    const speed = windAt.get(time) ?? windAt.get(to);
    if (speed === undefined || !Number.isFinite(speed)) continue;
    hours.push({ time, condition: conditionFromSymbol(symbol), wind: windFromSpeed(speed) });
  }
  hours.sort((a, b) => Date.parse(a.time) - Date.parse(b.time));
  return hours.slice(0, Math.max(0, limit));
}

/** The forecast hour that covers `now`, or undefined once the forecast has run out. */
export function hourAt(hours: readonly ForecastHour[], now: DateInput): ForecastHour | undefined {
  const at = toDate(now).getTime();
  return hours.find((hour) => {
    const start = Date.parse(hour.time);
    return start <= at && at < start + HOUR_MS;
  });
}

function isInstant(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  try {
    toDate(value);
    return true;
  } catch {
    return false;
  }
}

/** Type guard for one hour of forecast JSON from an API. `time` must be an ISO instant. */
export function isForecastHour(value: unknown): value is ForecastHour {
  if (!isRecord(value) || !isInstant(value.time)) return false;
  const { condition, wind } = value;
  return (
    SKY_CONDITIONS.some((known) => known === condition) &&
    WIND_LEVELS.some((known) => known === wind)
  );
}

/** The hours in a `{ hours: [...] }` response body. Anything malformed is dropped. */
export function readHours(body: unknown): ForecastHour[] {
  if (!isRecord(body) || !Array.isArray(body.hours)) return [];
  return body.hours.filter(isForecastHour);
}
