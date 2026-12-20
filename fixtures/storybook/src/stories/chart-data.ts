import { fromDayNumber, toDayNumber, type DailyCount } from '@cteic/charts/core';
import type { SankeyChartProps } from '@cteic/charts/react';

type Flows = Pick<SankeyChartProps, 'nodes' | 'links'>;

/** Energy from three sources, through two carriers, to three uses. */
export const energy: Flows = {
  nodes: [
    { id: 'wind', label: 'Wind', column: 0 },
    { id: 'gas', label: 'Gas', column: 0 },
    { id: 'solar', label: 'Solar', column: 0 },
    { id: 'power', label: 'Electricity', column: 1 },
    { id: 'heat', label: 'Heat', column: 1 },
    { id: 'homes', label: 'Homes', column: 2 },
    { id: 'industry', label: 'Industry', column: 2 },
    { id: 'losses', label: 'Losses', column: 2 },
  ],
  links: [
    { source: 'wind', target: 'power', value: 40 },
    { source: 'gas', target: 'power', value: 25 },
    { source: 'gas', target: 'heat', value: 20 },
    { source: 'solar', target: 'power', value: 15 },
    { source: 'power', target: 'homes', value: 35 },
    { source: 'power', target: 'industry', value: 30 },
    { source: 'power', target: 'losses', value: 15 },
    { source: 'heat', target: 'homes', value: 18 },
    { source: 'heat', target: 'losses', value: 2 },
  ],
};

/** Requests through a checkout, with labels too long for the space beside a node. */
export const longLabels: Flows = {
  nodes: [
    { id: 'visits', label: 'Visitors who opened the product page from a search', column: 0 },
    { id: 'basket', label: 'Added at least one item to the basket', column: 1 },
    { id: 'left', label: 'Left without adding anything to the basket', column: 1 },
    { id: 'paid', label: 'Paid for the order with a saved card', column: 2 },
    { id: 'dropped', label: 'Abandoned the basket at the delivery step', column: 2 },
  ],
  links: [
    { source: 'visits', target: 'basket', value: 12480 },
    { source: 'visits', target: 'left', value: 30125 },
    { source: 'basket', target: 'paid', value: 7310 },
    { source: 'basket', target: 'dropped', value: 5170 },
  ],
};

const REGIONS = ['North', 'South', 'East', 'West', 'Centre', 'Coast', 'Hills', 'Islands'];
const DEPOTS = ['Depot A', 'Depot B', 'Depot C', 'Depot D'];
const ROUTES = ['Road', 'Rail', 'Sea', 'Air', 'Courier', 'Collect'];

function denseFlows(): Flows {
  const nodes = [
    ...REGIONS.map((label) => ({ id: label, label, column: 0 })),
    ...DEPOTS.map((label) => ({ id: label, label, column: 1 })),
    ...ROUTES.map((label) => ({ id: label, label, column: 2 })),
  ];
  const inbound = REGIONS.flatMap((source, row) =>
    DEPOTS.map((target, column) => ({ source, target, value: 4 + ((row * 7 + column * 5) % 11) }))
  );
  const outbound = DEPOTS.flatMap((source, row) =>
    ROUTES.map((target, column) => ({ source, target, value: 6 + ((row * 3 + column * 4) % 9) }))
  );
  return { nodes, links: [...inbound, ...outbound] };
}

/** Eight regions to four depots to six routes: 56 ribbons. */
export const dense: Flows = denseFlows();

export const singleFlow: Flows = {
  nodes: [
    { id: 'in', label: 'Received', column: 0 },
    { id: 'out', label: 'Shipped', column: 1 },
  ],
  links: [{ source: 'in', target: 'out', value: 320 }],
};

/** One count per day, starting on `start`. */
function daysFrom(start: string, counts: readonly number[]): DailyCount[] {
  const first = toDayNumber(start) ?? 0;
  return counts.map((count, index) => ({ date: fromDayNumber(first + index), count }));
}

const SIX_WEEKS = [
  4, 6, 5, 7, 9, 0, 0, 5, 8, 6, 7, 11, 1, 0, 6, 7, 9, 8, 12, 0, 0, 3, 5, 4, 6, 7, 0, 0, 8, 9, 11,
  10, 14, 2, 0, 7, 6, 8, 9, 10, 0, 0,
];

export const DEPLOYS_FROM = '2025-03-03';
export const DEPLOYS_TO = '2025-04-13';

/** Deploys a day for six weeks from Monday 3 March 2025, after six earlier days. */
export const deploys: DailyCount[] = [
  ...daysFrom('2025-02-25', [5, 6, 4, 7, 0, 0]),
  ...daysFrom(DEPLOYS_FROM, SIX_WEEKS),
];

/** The same six weeks with no earlier days, so the first six means are partial. */
export const deploysWithoutHistory: DailyCount[] = daysFrom(DEPLOYS_FROM, SIX_WEEKS);

export const quietFortnight: DailyCount[] = daysFrom(
  DEPLOYS_FROM,
  Array.from({ length: 14 }, () => 0)
);
