import { describe, expect, it } from 'vitest';

import type { RawNode } from './raw-node.ts';
import { collapsePadding, MAX_NODES, toSnapshot, type SnapshotContext } from './snapshot.ts';

function node(overrides: Partial<RawNode>): RawNode {
  return {
    type: 'FRAME',
    name: 'Frame',
    width: 100,
    height: 50,
    fills: [],
    strokes: [],
    radius: null,
    layout: null,
    bound: {},
    text: null,
    component: null,
    children: [],
    ...overrides,
  };
}

const context: SnapshotContext = {
  file: 'Tonnta',
  theme: 'tonnta/eiri',
  variableNames: new Map([
    ['v-bg', 'color/bg'],
    ['v-md', 'space/md'],
    ['v-sm', 'space/sm'],
    ['v-radius', 'radius/md'],
    ['v-lg', 'font-size/lg'],
  ]),
  componentNames: new Set(['Button', 'Card']),
};

const screen = node({
  name: 'Sign in',
  width: 390.4,
  height: 844,
  fills: [{ hex: '#0b161e', opacity: 1, variableId: 'v-bg' }],
  layout: { mode: 'VERTICAL', gap: 16, padding: [16, 8, 16, 8] },
  bound: {
    itemSpacing: 'v-md',
    paddingTop: 'v-md',
    paddingBottom: 'v-md',
    paddingLeft: 'v-sm',
    paddingRight: 'v-sm',
  },
  children: [
    node({
      type: 'TEXT',
      name: 'Title',
      text: { characters: 'Welcome back', fontSize: 18 },
      bound: { fontSize: 'v-lg' },
    }),
    node({
      type: 'INSTANCE',
      name: 'Button',
      component: {
        name: 'Button',
        properties: { variant: 'primary', size: 'md', label: 'Sign in' },
      },
      children: [node({ type: 'TEXT', name: 'label' })],
    }),
    node({ name: 'Card', fills: [{ hex: '#ff00aa', opacity: 0.5 }], radius: 10 }),
  ],
});

describe('toSnapshot', () => {
  const result = toSnapshot(screen, context);

  it('describes layout and colour by token name', () => {
    expect(result.root).toMatchObject({
      name: 'Sign in',
      size: '390×844',
      fill: 'color/bg',
      layout: { direction: 'vertical', gap: 'space/md', padding: 'space/md space/sm' },
    });
  });

  it('reduces an instance to its component and properties', () => {
    expect(result.root.children?.[1]).toEqual({
      type: 'INSTANCE',
      name: 'Button',
      size: '100×50',
      component: {
        name: 'Button',
        properties: { variant: 'primary', size: 'md', label: 'Sign in' },
      },
    });
    expect(result.components).toEqual({ Button: 1 });
  });

  it('keeps text and its bound size', () => {
    expect(result.root.children?.[0]).toMatchObject({
      text: 'Welcome back',
      fontSize: 'font-size/lg',
    });
  });

  it('warns about raw values and a copied component', () => {
    expect(result.warnings.map(({ path, kind }) => `${kind} ${path}`)).toEqual([
      'detached Sign in/Card',
      'raw-colour Sign in/Card',
      'raw-radius Sign in/Card',
    ]);
    expect(result.root.children?.[2]).toMatchObject({ fill: '#ff00aa at 50%', radius: '10px' });
  });

  it('stops descending past the node limit', () => {
    const wide = node({
      children: Array.from({ length: MAX_NODES + 5 }, () => node({ children: [node({})] })),
    });
    const truncated = toSnapshot(wide, context);
    expect(truncated.warnings.some((warning) => warning.kind === 'truncated')).toBe(true);
  });
});

describe('collapsePadding', () => {
  const cases: [[string, string, string, string], string][] = [
    [['a', 'a', 'a', 'a'], 'a'],
    [['a', 'b', 'a', 'b'], 'a b'],
    [['a', 'b', 'c', 'd'], 'a b c d'],
  ];
  it.each(cases)('writes %j as %j', (sides, expected) => {
    expect(collapsePadding(sides)).toBe(expected);
  });
});
