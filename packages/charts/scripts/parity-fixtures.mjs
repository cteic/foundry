// Writes the output of the chart maths on fixed inputs as JSON, so a port to
// another language can be checked against it. Build the package first.
//
//   node packages/charts/scripts/parity-fixtures.mjs <out-file>
//
// With no file named, the JSON goes to standard output. The same source
// always writes the same bytes: nothing here reads the clock or a random
// number.

import { writeFileSync } from 'node:fs';
import process from 'node:process';

import {
  bucketDailyCounts,
  createLinearScale,
  fillDailyCounts,
  fromDayNumber,
  layoutSankey,
  layoutSankeyLabels,
  niceNumber,
  niceTicks,
  readSankeyMark,
  summarizeDailyCounts,
  toDayNumber,
  traceSankeyPath,
  trailingMean,
} from '../dist/core/index.js';
import {
  createBarLineGeometry,
  describeBar,
  describeSummary,
  formatCount,
  formatShortDate,
} from '../dist/react/bar-line-chart-geometry.js';
import { linearInputs, niceInputs, sankeyInputs, tickInputs } from './parity-inputs.mjs';

const BUCKETS = ['day', 'week', 'month'];
const WINDOWS = [1, 3, 7, 28];

/** A repeatable run of whole numbers below `limit`, from a fixed seed. */
function sequence(seed, length, limit) {
  let state = seed;
  return Array.from({ length }, () => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    return state % limit;
  });
}

function series(start, counts) {
  const first = toDayNumber(start) ?? 0;
  return counts.map((count, index) => ({ date: fromDayNumber(first + index), count }));
}

const quarter = series('2025-01-20', sequence(7, 90, 40)).filter(
  (day, index) => index % 6 !== 4 && day.count !== 0
);

const dailyInputs = [
  { name: 'a week with gaps', counts: series('2025-03-01', [4, 0, 0, 2, 9, 0, 1]), range: {} },
  {
    name: 'out of order with two counts on one day',
    counts: [
      { date: '2025-03-02', count: 1 },
      { date: '2025-03-01', count: 4 },
      { date: '2025-03-02', count: 5 },
      { date: '2025-03-09', count: 2.5 },
    ],
    range: {},
  },
  {
    name: 'cut to a range inside the data',
    counts: quarter,
    range: { from: '2025-02-10', to: '2025-03-20' },
  },
  {
    name: 'stretched past the data on both sides',
    counts: series('2025-03-03', [3, 8]),
    range: { from: '2025-02-24', to: '2025-03-12' },
  },
  {
    name: 'across a leap day and a year end',
    counts: [
      { date: '2023-12-30', count: 6 },
      { date: '2024-02-29', count: 11 },
      { date: '2024-03-01', count: 1 },
    ],
    range: {},
  },
  {
    name: 'dates that are not real and counts below zero are left out',
    counts: [
      { date: '2025-03-01', count: 1 },
      { date: '2025-02-30', count: 9 },
      { date: '2025-3-2', count: 9 },
      { date: '2025-03-02', count: -3 },
      { date: '2025-03-04', count: 2 },
    ],
    range: {},
  },
  { name: 'a quarter of made-up counts', counts: quarter, range: {} },
  { name: 'nothing', counts: [], range: {} },
  { name: 'only an open range', counts: [], range: { from: '2025-03-01' } },
  {
    name: 'a range that runs backwards',
    counts: [],
    range: { from: '2025-03-05', to: '2025-03-01' },
  },
];

function dailyCase({ name, counts, range }) {
  const filled = fillDailyCounts(counts, range);
  return {
    name,
    counts,
    range,
    filled,
    means: WINDOWS.map((windowDays) => ({ windowDays, means: trailingMean(filled, windowDays) })),
    buckets: BUCKETS.map((size) => ({ size, buckets: bucketDailyCounts(filled, size) })),
    summary: summarizeDailyCounts(filled),
  };
}

const words = { formatValue: formatCount, formatDate: formatShortDate, lineLabel: '7-day mean' };

const barLineInputs = [
  {
    name: 'a quarter by day',
    data: quarter,
    bucket: 'day',
    windowDays: 7,
    width: 720,
    height: 240,
  },
  {
    name: 'a quarter by week',
    data: quarter,
    bucket: 'week',
    windowDays: 7,
    width: 720,
    height: 240,
  },
  {
    name: 'a quarter by month, narrow',
    data: quarter,
    bucket: 'month',
    windowDays: 7,
    width: 360,
    height: 200,
  },
  {
    name: 'starts part-way through its data, so the mean is full from the first day',
    data: quarter,
    from: '2025-03-01',
    to: '2025-03-30',
    bucket: 'day',
    windowDays: 7,
    width: 640,
    height: 220,
  },
  {
    name: 'with a target above every bar',
    data: series('2025-03-01', [3, 5, 0, 2, 8, 1, 4, 6, 2, 0]),
    bucket: 'day',
    windowDays: 3,
    target: { value: 12, label: 'Target' },
    width: 480,
    height: 200,
  },
  {
    name: 'large counts',
    data: series('2025-06-01', sequence(11, 30, 2_400_000)),
    bucket: 'day',
    windowDays: 7,
    width: 900,
    height: 132,
  },
  {
    name: 'parts of one',
    data: series('2025-06-01', [0.2, 0.45, 0.1, 0, 0.3]),
    bucket: 'day',
    windowDays: 2,
    width: 400,
    height: 160,
  },
  {
    name: 'one day',
    data: series('2025-03-01', [5]),
    bucket: 'day',
    windowDays: 7,
    width: 300,
    height: 160,
  },
  {
    name: 'every day zero',
    data: series('2025-03-01', [0, 0, 0, 0]),
    bucket: 'day',
    windowDays: 7,
    width: 300,
    height: 160,
  },
  {
    name: 'smaller than its margins, so the plot closes to nothing',
    data: series('2025-03-01', [3, 5, 0, 2, 8]),
    bucket: 'day',
    windowDays: 3,
    width: 40,
    height: 40,
  },
  {
    name: 'a target below zero is left out',
    data: series('2025-03-01', [3, 5, 0, 2, 8]),
    bucket: 'day',
    windowDays: 3,
    target: { value: -3, label: 'Target' },
    width: 480,
    height: 200,
  },
  { name: 'no days', data: [], bucket: 'day', windowDays: 7, width: 300, height: 160 },
];

function barLineCase(options) {
  const geometry = createBarLineGeometry(options);
  return {
    ...options,
    geometry,
    barWords: geometry === null ? [] : geometry.bars.map((bar) => describeBar(bar, words)),
    summaryWords: geometry === null ? null : describeSummary(geometry.summary, words),
  };
}

function sankeyCase({ name, input, options, labels }) {
  const layout = layoutSankey(input, options);
  const marks = [
    ...layout.nodes.map((node) => ({ kind: 'node', id: node.id })),
    ...layout.links.map((link) => ({ kind: 'link', id: link.id })),
    { kind: 'node', id: 'not-in-the-diagram' },
    { kind: 'link', id: 'not->there' },
  ];
  return {
    name,
    input,
    options,
    layout,
    labelOptions: labels,
    labels: layoutSankeyLabels(layout, labels),
    marks: marks.map((mark) => {
      const trace = traceSankeyPath(layout, mark);
      return {
        mark,
        nodeIds: [...trace.nodeIds].sort(),
        linkIds: [...trace.linkIds].sort(),
        reading: readSankeyMark(layout, mark),
      };
    }),
  };
}

const fixtures = {
  source: '@cteic/charts',
  scales: {
    niceTicks: tickInputs.map(([min, max, count]) => ({
      min,
      max,
      count,
      ticks: niceTicks(min, max, count),
    })),
    niceNumber: niceInputs.flatMap((value) =>
      [true, false].map((round) => ({ value, round, nice: niceNumber(value, round) }))
    ),
    linear: linearInputs.map(({ domain, range, values }) => {
      const scale = createLinearScale({ domain, range });
      return { domain, range, values, scaled: values.map((value) => scale(value)) };
    }),
  },
  dailyCounts: dailyInputs.map(dailyCase),
  barLine: barLineInputs.map(barLineCase),
  sankey: sankeyInputs.map(sankeyCase),
};

const json = `${JSON.stringify(fixtures, null, 1)}\n`;
const out = process.argv[2];
if (out === undefined) {
  process.stdout.write(json);
} else {
  writeFileSync(out, json);
}
