import {
  bucketDailyCounts,
  fillDailyCounts,
  summarizeDailyCounts,
  toDayNumber,
  trailingMean,
  type BucketSize,
  type CountBucket,
  type DailyCount,
  type DailyMean,
  type DailySummary,
  type DateRange,
} from '../core/daily-counts.js';
import { lineTo, moveTo } from '../core/paths.js';
import { createLinearScale, niceTicks } from '../core/scales.js';

export const barLineMargin = { top: 28, right: 12, bottom: 28, left: 44 };

const NARROW_WIDTH = 520;
const BAR_GAP_SHARE = 0.15;
const MAX_BAR_GAP = 2;

/** A value on the axis that the reader should compare the bars with. */
export interface BarLineTarget {
  value: number;
  label: string;
}

export interface BarLineGeometryOptions {
  data: readonly DailyCount[];
  from?: string | undefined;
  to?: string | undefined;
  bucket: BucketSize;
  windowDays: number;
  target?: BarLineTarget | undefined;
  width: number;
  height: number;
}

export interface BarLineBar extends CountBucket {
  /** The whole column the bar stands in, from the top of the plot to the axis. */
  slotX: number;
  slotWidth: number;
  x: number;
  y: number;
  width: number;
  height: number;
  /** The trailing mean on the bar's last day. */
  mean: DailyMean | null;
}

export interface BarLineTick {
  value: number;
  position: number;
}

export interface BarLineDateTick {
  date: string;
  position: number;
}

export interface BarLineGeometry {
  bars: BarLineBar[];
  /** The mean over a full window. */
  linePath: string;
  /** The mean over the first days, which have less than a full window behind them. */
  partialLinePath: string;
  yTicks: BarLineTick[];
  xTicks: BarLineDateTick[];
  /** Where the target line goes. Null when there is no target. */
  targetY: number | null;
  /** The y position of zero. */
  baseline: number;
  summary: DailySummary;
}

type Scale = (value: number) => number;

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

function dayOf(date: string): number {
  return toDayNumber(date) ?? 0;
}

function tracePath(means: readonly DailyMean[], scaleX: Scale, scaleY: Scale): string {
  if (means.length < 2) {
    return '';
  }
  return means
    .map((entry, index) => {
      const x = round(scaleX(dayOf(entry.date)));
      const y = round(scaleY(entry.mean));
      return index === 0 ? moveTo(x, y) : lineTo(x, y);
    })
    .join('');
}

interface Scales {
  scaleX: Scale;
  scaleY: Scale;
  means: readonly DailyMean[];
}

function placeBars(buckets: CountBucket[], { scaleX, scaleY, means }: Scales): BarLineBar[] {
  const meanByDate = new Map(means.map((entry) => [entry.date, entry]));
  const baseline = scaleY(0);
  return buckets.map((bucket) => {
    const slotX = scaleX(dayOf(bucket.start) - 0.5);
    const slotWidth = Math.max(0, scaleX(dayOf(bucket.end) + 0.5) - slotX);
    const gap = Math.min(MAX_BAR_GAP, slotWidth * BAR_GAP_SHARE);
    const y = scaleY(bucket.count);
    return {
      ...bucket,
      slotX: round(slotX),
      slotWidth: round(slotWidth),
      x: round(slotX + gap),
      y: round(y),
      width: round(Math.max(slotWidth - gap * 2, 0.5)),
      height: round(Math.max(0, baseline - y)),
      mean: meanByDate.get(bucket.end) ?? null,
    };
  });
}

function pickDateTicks(days: readonly DailyCount[], scaleX: Scale, width: number) {
  const wanted = Math.min(days.length, width < NARROW_WIDTH ? 4 : 7);
  const ticks = new Map<string, BarLineDateTick>();
  for (let step = 0; step < wanted; step += 1) {
    const index = wanted === 1 ? 0 : Math.round((step * (days.length - 1)) / (wanted - 1));
    const day = days[index];
    if (day !== undefined) {
      ticks.set(day.date, { date: day.date, position: round(scaleX(dayOf(day.date))) });
    }
  }
  return [...ticks.values()];
}

function usableTarget(target: BarLineTarget | undefined): BarLineTarget | undefined {
  return target !== undefined && Number.isFinite(target.value) && target.value >= 0
    ? target
    : undefined;
}

function rangeOf(from: string | undefined, to: string | undefined): DateRange {
  return { ...(from === undefined ? {} : { from }), ...(to === undefined ? {} : { to }) };
}

/**
 * The trailing mean for each day drawn. Counts dated before the first day
 * drawn go into the mean, so a chart that starts part-way through its data
 * has a full window from its first day.
 */
function meansFor(days: readonly DailyCount[], options: BarLineGeometryOptions): DailyMean[] {
  const first = days[0]?.date ?? '';
  const last = days[days.length - 1]?.date ?? '';
  const earliest = fillDailyCounts(options.data)[0]?.date ?? first;
  const history = fillDailyCounts(options.data, rangeOf(earliest < first ? earliest : first, last));
  return trailingMean(history, options.windowDays).filter((entry) => entry.date >= first);
}

/** The top of the axis: a round number at or above everything drawn. */
function axisValues(highest: number): number[] {
  const ticks = niceTicks(0, highest > 0 ? highest : 1).filter((value) => value >= 0);
  return ticks.length > 1 ? ticks : [0, 1];
}

/**
 * Everything the drawing needs. Bars and line share one axis that starts at
 * zero. The line is always the mean per day, whatever the bars are bucketed
 * by. Null when there are no days to draw, or when the counts are too large
 * to add up. A target that is negative or not a number is left out. In a
 * container smaller than the margins the plot closes to nothing: no bar gets
 * a negative size.
 */
export function createBarLineGeometry(options: BarLineGeometryOptions): BarLineGeometry | null {
  const { width, height } = options;
  const target = usableTarget(options.target);
  const right = Math.max(barLineMargin.left, width - barLineMargin.right);
  const bottom = Math.max(barLineMargin.top, height - barLineMargin.bottom);
  const days = fillDailyCounts(options.data, rangeOf(options.from, options.to));
  const firstDay = days[0];
  const lastDay = days[days.length - 1];
  if (firstDay === undefined || lastDay === undefined) {
    return null;
  }
  const buckets = bucketDailyCounts(days, options.bucket);
  const means = meansFor(days, options);
  const highest = Math.max(
    ...buckets.map((bucket) => bucket.count),
    ...means.map((entry) => entry.mean),
    target?.value ?? 0
  );
  if (!Number.isFinite(highest)) {
    return null;
  }
  const values = axisValues(highest);
  const scaleX = createLinearScale({
    domain: [dayOf(firstDay.date) - 0.5, dayOf(lastDay.date) + 0.5],
    range: [barLineMargin.left, right],
  });
  const scaleY = createLinearScale({
    domain: [0, values[values.length - 1] ?? 1],
    range: [bottom, barLineMargin.top],
  });
  const firstFull = means.findIndex((entry) => !entry.isPartial);
  const fullFrom = firstFull === -1 ? means.length : firstFull;
  return {
    bars: placeBars(buckets, { scaleX, scaleY, means }),
    linePath: tracePath(means.slice(fullFrom), scaleX, scaleY),
    partialLinePath: tracePath(means.slice(0, fullFrom + 1), scaleX, scaleY),
    yTicks: values.map((value) => ({ value, position: round(scaleY(value)) })),
    xTicks: pickDateTicks(days, scaleX, width),
    targetY: target === undefined ? null : round(scaleY(target.value)),
    baseline: round(scaleY(0)),
    summary: summarizeDailyCounts(days),
  };
}

export interface BarLineWords {
  formatValue: (value: number) => string;
  formatDate: (date: string) => string;
  lineLabel: string;
}

/** A count with thousands separators. */
export function formatCount(value: number): string {
  return value.toLocaleString('en-US');
}

/** A `YYYY-MM-DD` date as a short month and day, such as "Mar 7". */
export function formatShortDate(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

function meanText(mean: number): string {
  return mean.toFixed(1);
}

/** A bar's mean as text, saying so when it covers less than the full window. */
export function describeBarMean(mean: DailyMean | null): string {
  if (mean === null) {
    return '–';
  }
  return mean.isPartial
    ? `${meanText(mean.mean)} over ${String(mean.observedDays)} days`
    : meanText(mean.mean);
}

/** One bar as a sentence: its day or its days, its count and the mean on its last day. */
export function describeBar(bar: BarLineBar, words: BarLineWords): string {
  const { formatDate, formatValue, lineLabel } = words;
  const when =
    bar.start === bar.end
      ? formatDate(bar.start)
      : `${formatDate(bar.start)} to ${formatDate(bar.end)}`;
  return `${when}: ${formatValue(bar.count)}. ${lineLabel}: ${describeBarMean(bar.mean)}.`;
}

/** The whole series as a sentence: total, peak day, mean per day and active days. */
export function describeSummary(summary: DailySummary, words: BarLineWords): string {
  const { formatDate, formatValue } = words;
  const peak =
    summary.peak === null
      ? 'No peak'
      : `Peak ${formatValue(summary.peak.count)} on ${formatDate(summary.peak.date)}`;
  const active = `${String(summary.activeDays)} active of ${String(summary.days)} days`;
  return `Total ${formatValue(summary.total)}. ${peak}. Mean ${meanText(summary.meanPerDay)} a day. ${active}.`;
}
