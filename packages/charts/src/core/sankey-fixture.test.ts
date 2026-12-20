import { describe, expect, it } from 'vitest';

import fixture from './sankey-energy.fixture.json' with { type: 'json' };
import { layoutSankey } from './sankey.js';

// The layout of one diagram, recorded in full. Any change to the file's
// numbers or paths changes what every Sankey chart draws.

describe('layoutSankey against the recorded energy diagram', () => {
  it('gives every node and ribbon the recorded position', () => {
    expect(layoutSankey(fixture.input, fixture.options)).toEqual(fixture.layout);
  });

  it('gives the same layout on a second run', () => {
    const first = layoutSankey(fixture.input, fixture.options);
    const second = layoutSankey(fixture.input, fixture.options);

    expect(second).toEqual(first);
  });

  it('keeps the node order of the input', () => {
    const ids = layoutSankey(fixture.input, fixture.options).nodes.map((node) => node.id);

    expect(ids).toEqual(fixture.input.nodes.map((node) => node.id));
  });
});
