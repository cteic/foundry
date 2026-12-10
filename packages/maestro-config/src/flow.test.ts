import { describe, expect, it } from 'vitest';

import { parseFlow } from './flow.ts';

const FLOW = `# Maestro E2E: cart tab to checkout
# Source feature: apps/mobile/src/cart/cart.feature
#                 packages/features/src/checkout/checkout.feature
#
# Device-run flow. See README.md.

appId: com.example.app
tags:
  - pr
  - nightly
---
- launchApp
- extendedWaitUntil:
    visible:
      id: 'screen-cart'
- assertVisible:
    id: "screen-checkout"
- assertVisible:
    id: 'cart-item'
`;

describe('parseFlow', () => {
  it('reads appId and tags from the config section', () => {
    expect(parseFlow(FLOW)).toMatchObject({ appId: 'com.example.app', tags: ['pr', 'nightly'] });
  });

  it('reads every feature listed under "Source feature", including continuation lines', () => {
    expect(parseFlow(FLOW).sourceFeatures).toEqual([
      'apps/mobile/src/cart/cart.feature',
      'packages/features/src/checkout/checkout.feature',
    ]);
  });

  it('ignores feature paths mentioned after the source list ends', () => {
    const flow = parseFlow(`# Title\n#\n# See other.feature for background.\nappId: a\n`);

    expect(flow.sourceFeatures).toEqual([]);
  });

  it('reads screen-level testIDs in either quote style, and skips other IDs', () => {
    expect(parseFlow(FLOW).screenIds).toEqual(['screen-cart', 'screen-checkout']);
  });

  it('reports a flow without a config section or header', () => {
    expect(parseFlow('- launchApp\n')).toMatchObject({ appId: null, tags: [], header: [] });
  });
});

describe('parseFlow config section', () => {
  it('reads inline tags and a quoted appId', () => {
    const flow = parseFlow(`appId: "com.example.app"\ntags: [pr, 'release']\n---\n- launchApp\n`);

    expect(flow).toMatchObject({ appId: 'com.example.app', tags: ['pr', 'release'] });
  });

  it('ignores keys after the config section', () => {
    const flow = parseFlow(`- launchApp\n---\nappId: late\n`);

    expect(flow.appId).toBeNull();
  });
});
