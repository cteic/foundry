import { describe, expect, it } from 'vitest';

import {
  bucketDailyCounts,
  fillDailyCounts,
  fromDayNumber,
  summarizeDailyCounts,
  toDayNumber,
  trailingMean,
  type DailyCount,
} from './daily-counts.js';

function series(start: string, counts: number[]): DailyCount[] {
  const first = toDayNumber(start) ?? 0;
  return counts.map((count, index) => ({ date: fromDayNumber(first + index), count }));
}

describe('toDayNumber', () => {
  it('reads a calendar date and writes it back', () => {
    expect(toDayNumber('1970-01-02')).toBe(1);
    expect(fromDayNumber(toDayNumber('2024-02-29') ?? 0)).toBe('2024-02-29');
  });

  it('refuses a date that is not real or not in the form it expects', () => {
    expect(toDayNumber('2025-02-30')).toBeNull();
    expect(toDayNumber('2025-2-3')).toBeNull();
    expect(toDayNumber('yesterday')).toBeNull();
  });
});

describe('fillDailyCounts', () => {
  it('gives a missing day a count of zero', () => {
    const days = fillDailyCounts([
      { date: '2025-03-01', count: 4 },
      { date: '2025-03-04', count: 2 },
    ]);

    expect(days).toEqual([
      { date: '2025-03-01', count: 4 },
      { date: '2025-03-02', count: 0 },
      { date: '2025-03-03', count: 0 },
      { date: '2025-03-04', count: 2 },
    ]);
  });

  it('sorts the days and adds two counts on the same day', () => {
    const days = fillDailyCounts([
      { date: '2025-03-02', count: 1 },
      { date: '2025-03-01', count: 4 },
      { date: '2025-03-02', count: 5 },
    ]);

    expect(days).toEqual([
      { date: '2025-03-01', count: 4 },
      { date: '2025-03-02', count: 6 },
    ]);
  });

  it('stretches to the range asked for, and cuts to it', () => {
    const days = fillDailyCounts(
      [
        { date: '2025-03-02', count: 3 },
        { date: '2025-03-09', count: 8 },
      ],
      { from: '2025-03-01', to: '2025-03-03' }
    );

    expect(days.map((day) => day.count)).toEqual([0, 3, 0]);
  });

  it('crosses a leap day and a year end', () => {
    const days = fillDailyCounts([], { from: '2024-02-28', to: '2024-03-01' });

    expect(days.map((day) => day.date)).toEqual(['2024-02-28', '2024-02-29', '2024-03-01']);
    expect(fillDailyCounts([], { from: '2024-12-31', to: '2025-01-01' })).toHaveLength(2);
  });

  it('leaves out a date that is not real and a count it cannot use', () => {
    const days = fillDailyCounts([
      { date: '2025-03-01', count: 1 },
      { date: '2025-02-30', count: 9 },
      { date: '2025-03-02', count: Number.NaN },
      { date: '2025-03-02', count: -3 },
    ]);

    expect(days).toEqual([{ date: '2025-03-01', count: 1 }]);
  });

  it('is empty with nothing to set the range from, or a range that runs backwards', () => {
    expect(fillDailyCounts([])).toEqual([]);
    expect(fillDailyCounts([], { from: '2025-03-01' })).toEqual([]);
    expect(fillDailyCounts([], { from: '2025-03-05', to: '2025-03-01' })).toEqual([]);
  });

  it('refuses a range too long to be a daily series', () => {
    expect(() => fillDailyCounts([], { from: '1900-01-01', to: '2025-01-01' })).toThrow(RangeError);
  });
});

describe('trailingMean', () => {
  it('uses the full window once six earlier days are there', () => {
    const means = trailingMean(series('2025-03-01', [7, 0, 7, 0, 7, 0, 7, 14]));

    expect(means[6]).toEqual({ date: '2025-03-07', mean: 4, observedDays: 7, isPartial: false });
    expect(means[7]).toEqual({ date: '2025-03-08', mean: 5, observedDays: 7, isPartial: false });
  });

  it('flags an early day and divides by the days it has', () => {
    const means = trailingMean(series('2025-03-01', [6, 0, 3]));

    expect(means).toEqual([
      { date: '2025-03-01', mean: 6, observedDays: 1, isPartial: true },
      { date: '2025-03-02', mean: 3, observedDays: 2, isPartial: true },
      { date: '2025-03-03', mean: 3, observedDays: 3, isPartial: true },
    ]);
  });

  it('counts a filled-in zero day in the mean', () => {
    const days = fillDailyCounts([
      { date: '2025-03-01', count: 6 },
      { date: '2025-03-03', count: 0 },
    ]);

    expect(trailingMean(days, 3)[2]?.mean).toBe(2);
  });

  it('takes another window length', () => {
    const means = trailingMean(series('2025-03-01', [2, 4, 6, 8]), 2);

    expect(means.map((entry) => entry.mean)).toEqual([2, 3, 5, 7]);
    expect(means.map((entry) => entry.isPartial)).toEqual([true, false, false, false]);
  });

  it('treats a window that is not a number, or below one day, as one day', () => {
    const days = series('2025-03-01', [2, 4]);

    expect(trailingMean(days, Number.NaN).map((entry) => entry.mean)).toEqual([2, 4]);
    expect(trailingMean(days, 0).map((entry) => entry.mean)).toEqual([2, 4]);
  });

  it('is empty for an empty series', () => {
    expect(trailingMean([])).toEqual([]);
  });
});

describe('bucketDailyCounts', () => {
  // 2025-03-01 is a Saturday.
  const days = series('2025-03-01', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);

  it('keeps one bucket a day', () => {
    const buckets = bucketDailyCounts(days, 'day');

    expect(buckets).toHaveLength(10);
    expect(buckets[0]).toEqual({ start: '2025-03-01', end: '2025-03-01', count: 1 });
  });

  it('adds up weeks from Monday, and reports the days a cut week covers', () => {
    expect(bucketDailyCounts(days, 'week')).toEqual([
      { start: '2025-03-01', end: '2025-03-02', count: 3 },
      { start: '2025-03-03', end: '2025-03-09', count: 42 },
      { start: '2025-03-10', end: '2025-03-10', count: 10 },
    ]);
  });

  it('adds up calendar months', () => {
    const acrossMonths = series('2025-01-30', [1, 2, 4, 8]);

    expect(bucketDailyCounts(acrossMonths, 'month')).toEqual([
      { start: '2025-01-30', end: '2025-01-31', count: 3 },
      { start: '2025-02-01', end: '2025-02-02', count: 12 },
    ]);
  });

  it('keeps the same total whatever the bucket', () => {
    for (const size of ['day', 'week', 'month'] as const) {
      const total = bucketDailyCounts(days, size).reduce((sum, bucket) => sum + bucket.count, 0);
      expect(total).toBe(55);
    }
  });
});

describe('summarizeDailyCounts', () => {
  it('finds the total, the peak, the mean per calendar day and the active days', () => {
    const summary = summarizeDailyCounts(series('2025-03-01', [0, 5, 9, 0, 9, 1]));

    expect(summary).toEqual({
      total: 24,
      days: 6,
      activeDays: 4,
      meanPerDay: 4,
      peak: { date: '2025-03-03', count: 9 },
    });
  });

  it('has no peak when every day is zero', () => {
    const summary = summarizeDailyCounts(series('2025-03-01', [0, 0, 0]));

    expect(summary).toEqual({ total: 0, days: 3, activeDays: 0, meanPerDay: 0, peak: null });
  });

  it('divides nothing by nothing as zero', () => {
    expect(summarizeDailyCounts([]).meanPerDay).toBe(0);
  });
});
