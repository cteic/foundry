// The fixed inputs of `parity-fixtures.mjs` that need none of the chart maths.

const energy = {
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

const small = {
  nodes: [
    { id: 'a', label: 'A', column: 0 },
    { id: 'b', label: 'B', column: 1 },
    { id: 'c', label: 'C', column: 1 },
  ],
  links: [
    { source: 'a', target: 'b', value: 30 },
    { source: 'a', target: 'c', value: 10 },
  ],
};

const ends = Array.from({ length: 12 }, (_, index) => `end-${String(index)}`);
const crowd = Array.from({ length: 30 }, (_, index) => `end-${String(index)}`);

/** One start that splits evenly, or with one large flow first. */
function fan(targets, first) {
  return {
    nodes: [
      { id: 'start', label: 'Start', column: 0 },
      ...targets.map((id) => ({ id, label: id, column: 1 })),
    ],
    links: targets.map((target, index) => ({
      source: 'start',
      target,
      value: index === 0 ? first : 1,
    })),
  };
}

/** Ids that hold the text a link id joins its two ends with. */
const joined = {
  nodes: [
    { id: 'a->b', label: 'A to B', column: 0 },
    { id: 'a', label: 'A', column: 0 },
    { id: 'c', label: 'C', column: 1 },
    { id: 'b->c', label: 'B to C', column: 1 },
    { id: 'é x/y?', label: 'Éire agus Albain', column: 1 },
  ],
  links: [
    { source: 'a->b', target: 'c', value: 5 },
    { source: 'a', target: 'b->c', value: 3 },
    { source: 'a', target: 'é x/y?', value: 2 },
  ],
};

/** Money in, through accounts, to where it went. Columns skip numbers and some links jump one. */
const budget = {
  nodes: [
    { id: 'salary', label: 'Salary', column: 1, color: '#257de0' },
    { id: 'freelance', label: 'Freelance', column: 1 },
    { id: 'idle', label: 'An account nothing went through', column: 1 },
    { id: 'current', label: 'Current account', column: 4 },
    { id: 'savings', label: 'Savings', column: 4 },
    { id: 'rent', label: 'Rent', column: 9 },
    { id: 'food', label: 'Food', column: 9 },
    { id: 'pension', label: 'Pension and long-term investments', column: 9 },
  ],
  links: [
    { source: 'salary', target: 'current', value: 3200.5 },
    { source: 'salary', target: 'savings', value: 400 },
    { source: 'salary', target: 'pension', value: 310.25 },
    { source: 'freelance', target: 'current', value: 650 },
    { source: 'freelance', target: 'current', value: 125.75 },
    { source: 'current', target: 'rent', value: 1500 },
    { source: 'current', target: 'food', value: 612.4 },
    { source: 'savings', target: 'pension', value: 150 },
    { source: 'rent', target: 'current', value: 20 },
    { source: 'current', target: 'savings', value: 80 },
    { source: 'current', target: 'missing', value: 5 },
    { source: 'food', target: 'rent', value: 0 },
    { source: 'savings', target: 'food', value: -4 },
  ],
};

export const sankeyInputs = [
  {
    name: 'worked out by hand',
    input: small,
    options: { width: 212, height: 116 },
    labels: { height: 116 },
  },
  { name: 'energy', input: energy, options: { width: 800, height: 400 }, labels: { height: 400 } },
  {
    name: 'money, with gaps in the columns and links it cannot draw',
    input: budget,
    options: {
      width: 640,
      height: 320,
      nodeWidth: 10,
      nodeGap: 12,
      margin: { right: 120, top: 16 },
    },
    labels: { height: 320, maxCharacters: 16, lineHeight: 14, offset: 6 },
  },
  {
    name: 'many small ends, so labels are moved apart',
    input: {
      nodes: [
        { id: 'start', label: 'Start', column: 0 },
        ...ends.map((id) => ({ id, label: id, column: 1 })),
      ],
      links: ends.map((target, index) => ({
        source: 'start',
        target,
        value: index === 0 ? 1000 : 1,
      })),
    },
    options: { width: 600, height: 300, nodeGap: 2 },
    labels: { height: 300, lineHeight: 16 },
  },
  {
    name: 'a crowded column, so the gap shrinks',
    input: fan(crowd, 1),
    options: { width: 600, height: 200 },
    labels: { height: 200 },
  },
  {
    name: 'more labels than the height has room for',
    input: fan(ends, 1000),
    options: { width: 600, height: 100, nodeGap: 2 },
    labels: { height: 100, lineHeight: 16 },
  },
  {
    name: 'too narrow for its columns',
    input: energy,
    options: { width: 20, height: 200 },
    labels: { height: 200 },
  },
  {
    name: 'ids that hold the join, and a label cut to its ellipsis',
    input: joined,
    options: { width: 400, height: 200 },
    labels: { height: 200, maxCharacters: 1 },
  },
  {
    name: 'labels with no room at all',
    input: joined,
    options: { width: 400, height: 200 },
    labels: { height: 200, maxCharacters: 0 },
  },
  {
    name: 'a label cut in the middle',
    input: joined,
    options: { width: 400, height: 200 },
    labels: { height: 200, maxCharacters: 6 },
  },
  {
    name: 'no flow',
    input: { nodes: small.nodes, links: [] },
    options: { width: 400, height: 200 },
    labels: { height: 200 },
  },
  {
    name: 'one flow at the full height',
    input: { nodes: small.nodes, links: [{ source: 'a', target: 'b', value: 7 }] },
    options: { width: 800, height: 400 },
    labels: { height: 400 },
  },
];

export const tickInputs = [
  [0, 100, 5],
  [0.1, 0.5, 5],
  [0, 1, 5],
  [0, 39, 5],
  [0, 2_399_117, 5],
  [0, 0.45, 5],
  [-12, 37, 6],
  [3, 4, 3],
  [0, 7, 8],
];

export const niceInputs = [0.07, 0.15, 1, 1.5, 2.9, 3, 6.99, 7, 11, 35, 75, 100, 2_399_117];

export const linearInputs = [
  { domain: [0, 100], range: [0, 200], values: [0, 50, 100, -10, 125] },
  { domain: [0, 100], range: [200, 0], values: [0, 25, 100] },
  { domain: [5, 5], range: [0, 100], values: [5, 9] },
  {
    domain: [20_117.5, 20_147.5],
    range: [44, 708],
    values: [20_117.5, 20_118, 20_132.25, 20_147.5],
  },
];
