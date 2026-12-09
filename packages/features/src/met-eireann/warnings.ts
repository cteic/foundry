import { DEFAULT_LOCALE, toDate, type DateInput } from '@cteic/utils';

import { decodeEntities, firstInfo, plainText, tag, tags } from './cap.ts';
import { isRecord } from './guards.ts';

/**
 * Met Éireann's current weather warnings, read from its warnings RSS feed and
 * the CAP file each item links to. Met Éireann's licence for live forecast
 * data requires sites that show it to show these warnings too, kept current
 * and without changing the time of issue, onset, expiry, area, description,
 * severity, certainty, event or headline. So the parser keeps those fields as
 * sent. It only turns the description's HTML into plain text, and drops a
 * warning once it has expired.
 */

export const WARNINGS_RSS = 'https://www.met.ie/warningsxml/rss.xml';
const CAP_HOST = 'https://cap.met.ie/';

export const WARNING_LEVELS = ['yellow', 'orange', 'red'] as const;
export type WarningLevel = (typeof WARNING_LEVELS)[number];

export interface WeatherWarning {
  id: string;
  event: string;
  headline: string;
  description: string;
  area: string;
  /** CAP severity: Moderate is Status Yellow, Severe is Orange, Extreme is Red. */
  severity: string;
  certainty: string;
  level: WarningLevel;
  /** ISO times as Met Éireann sent them. */
  issued: string;
  onset: string;
  expires: string;
}

export function isRssFeed(text: string): boolean {
  return /<rss[\s>]/.test(text) && /<channel[\s>]/.test(text);
}

/** The CAP links in the warnings RSS feed, limited to Met Éireann's own CAP host, once each. */
export function capLinks(rss: string): string[] {
  const links = [...rss.matchAll(/<link>([^<]+)<\/link>/g)].map(([, link = '']) => link.trim());
  return [...new Set(links.filter((link) => link.startsWith(CAP_HOST)))];
}

const AWARENESS_LEVEL = /<valueName>awareness_level<\/valueName>\s*<value>([^<]+)<\/value>/;

/** Each required warning field and the CAP element it comes from. */
const CAP_FIELDS = [
  ['id', 'identifier'],
  ['event', 'event'],
  ['headline', 'headline'],
  ['severity', 'severity'],
  ['certainty', 'certainty'],
  ['issued', 'sent'],
  ['onset', 'onset'],
  ['expires', 'expires'],
] as const;

type CapField = (typeof CAP_FIELDS)[number][0];
type CapFields = Record<CapField, string>;

function hasEveryField(fields: Partial<CapFields>): fields is CapFields {
  return CAP_FIELDS.every(([field]) => fields[field] !== undefined);
}

/** Every required field, or undefined when any one is missing. */
function capFields(xml: string): CapFields | undefined {
  const fields: Partial<CapFields> = {};
  for (const [field, element] of CAP_FIELDS) {
    const value = tag(xml, element);
    if (value !== undefined) fields[field] = value;
  }
  return hasEveryField(fields) ? fields : undefined;
}

/** Every area the first `info` block names, once each, joined with semicolons. */
function capArea(xml: string): string | undefined {
  const areas = [...new Set(tags(firstInfo(xml), 'areaDesc').map(decodeEntities))];
  return areas.length === 0 ? undefined : areas.join('; ');
}

/**
 * What a CAP file holds: a warning to show, an alert to leave out on purpose
 * (an exercise, a cancellation, or a level below Yellow), or a malformed file
 * that is missing something a warning needs.
 */
export type CapOutcome =
  { kind: 'warning'; warning: WeatherWarning } | { kind: 'ignored' } | { kind: 'malformed' };

function isIgnored(xml: string): boolean {
  return tag(xml, 'status') !== 'Actual' || tag(xml, 'msgType') === 'Cancel';
}

function awarenessLevel(xml: string): WarningLevel | 'other' | undefined {
  const named = AWARENESS_LEVEL.exec(xml)?.[1]?.toLowerCase();
  if (named === undefined) return undefined;
  return WARNING_LEVELS.find((level) => named.includes(level)) ?? 'other';
}

/** Reads one CAP file and says whether it is a warning, ignored or malformed. */
export function readCap(xml: string): CapOutcome {
  if (tag(xml, 'status') === undefined) return { kind: 'malformed' };
  if (isIgnored(xml)) return { kind: 'ignored' };
  const level = awarenessLevel(xml);
  if (level === 'other') return { kind: 'ignored' };
  const fields = capFields(xml);
  const area = capArea(xml);
  if (level === undefined || fields === undefined || area === undefined) {
    return { kind: 'malformed' };
  }
  const { id, event, headline, severity, certainty, issued, onset, expires } = fields;
  if ([issued, onset, expires].some((time) => Number.isNaN(Date.parse(time)))) {
    return { kind: 'malformed' };
  }
  const warning: WeatherWarning = {
    id,
    event: decodeEntities(event),
    headline: decodeEntities(headline),
    description: plainText(tag(xml, 'description') ?? ''),
    area,
    severity,
    certainty,
    level,
    issued,
    onset,
    expires,
  };
  return { kind: 'warning', warning };
}

/** One CAP alert, or undefined when it is not an actual Yellow, Orange or Red warning. */
export function parseCap(xml: string): WeatherWarning | undefined {
  const outcome = readCap(xml);
  return outcome.kind === 'warning' ? outcome.warning : undefined;
}

/** Warnings that have not expired at `now`, soonest onset first. */
export function currentWarnings(
  warnings: readonly WeatherWarning[],
  now: DateInput
): WeatherWarning[] {
  const at = toDate(now).getTime();
  return warnings
    .filter((warning) => Date.parse(warning.expires) > at)
    .sort((a, b) => Date.parse(a.onset) - Date.parse(b.onset));
}

export interface IrishDateTimeOptions {
  /** An IANA time zone. Pass `'Europe/Dublin'` for Irish time. */
  timeZone: string;
  locale?: string;
}

const FORMATTERS = new Map<string, Intl.DateTimeFormat>();

function formatter(timeZone: string, locale: string): Intl.DateTimeFormat {
  const key = `${locale}|${timeZone}`;
  const cached = FORMATTERS.get(key);
  if (cached !== undefined) return cached;
  const created = new Intl.DateTimeFormat(locale, {
    timeZone,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  FORMATTERS.set(key, created);
  return created;
}

/**
 * A warning time as `Tue 8 Dec, 10:00`, built from parts so every browser
 * and runtime shows the same text.
 */
export function irishDateTime(iso: DateInput, options: IrishDateTimeOptions): string {
  const locale = options.locale ?? DEFAULT_LOCALE;
  const parts = new Map(
    formatter(options.timeZone, locale)
      .formatToParts(toDate(iso))
      .map((part) => [part.type, part.value])
  );
  const part = (type: Intl.DateTimeFormatPartTypes): string => parts.get(type) ?? '';
  return `${part('weekday')} ${part('day')} ${part('month')}, ${part('hour')}:${part('minute')}`;
}

const TEXT_FIELDS = [
  'id',
  'event',
  'headline',
  'description',
  'area',
  'severity',
  'certainty',
  'issued',
  'onset',
  'expires',
] as const;

/** Type guard for one warning in JSON from an API. */
export function isWeatherWarning(value: unknown): value is WeatherWarning {
  if (!isRecord(value)) return false;
  const { level } = value;
  return (
    TEXT_FIELDS.every((field) => typeof value[field] === 'string') &&
    WARNING_LEVELS.some((known) => known === level)
  );
}

/** The warnings in a `{ warnings: [...] }` response body. Anything malformed is dropped. */
export function readWarnings(body: unknown): WeatherWarning[] {
  if (!isRecord(body) || !Array.isArray(body.warnings)) return [];
  return body.warnings.filter(isWeatherWarning);
}
