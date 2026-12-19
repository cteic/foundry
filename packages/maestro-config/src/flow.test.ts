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

describe('parseFlow comments', () => {
  it.each([
    ['inline tags', 'tags: [pr] # Run on PRs\n'],
    ['block tags', 'tags: # When CI runs it\n  - pr # Run on PRs\n'],
    ['a comment and a blank line inside the list', 'tags:\n  # Run on PRs\n\n  - pr\n'],
    ['a list at the same indent as its key', 'tags:\n- pr\n'],
  ])('reads %s', (_name, tags) => {
    expect(parseFlow(`appId: com.example.app # The app\n${tags}---\n`)).toMatchObject({
      appId: 'com.example.app',
      tags: ['pr'],
    });
  });

  it('reads a doubled single quote as an apostrophe, not the end of the value', () => {
    const inline = parseFlow(`appId: a\ntags: ['it''s # 2', pr] # Run on PRs\n---\n`);
    const block = parseFlow(`appId: a\ntags:\n  - 'it''s # 2' # Note\n  - pr\n---\n`);

    expect(inline.tags).toEqual(["it's # 2", 'pr']);
    expect(block.tags).toEqual(["it's # 2", 'pr']);
  });

  it('keeps a "#" inside quotes or inside a word', () => {
    expect(parseFlow(`appId: a#b\ntags: ['pr # 1', "it's # 2"]\n---\n`)).toMatchObject({
      appId: 'a#b',
      tags: ['pr # 1', "it's # 2"],
    });
  });
});

describe('parseFlow screen assertions', () => {
  it.each([
    ['assertVisible', `- assertVisible:\n    id: 'screen-cart'\n`],
    ['assertVisible after another key', `- assertVisible:\n    text: A\n    id: screen-cart # x\n`],
    ['inline assertVisible', `- assertVisible: { text: 'A', id: 'screen-cart' }\n`],
    [
      'extendedWaitUntil',
      `- extendedWaitUntil:\n    timeout: 1\n    visible:\n      id: screen-cart\n`,
    ],
    [
      'extendedWaitUntil with inline visible',
      `- extendedWaitUntil:\n    visible: { id: screen-cart }\n`,
    ],
    [
      'inline extendedWaitUntil',
      `- extendedWaitUntil: { timeout: 1, visible: { id: screen-cart } }\n`,
    ],
    [
      'an assertion nested in runFlow',
      `- runFlow:\n    commands:\n    - tapOn: A\n    - assertVisible:\n        id: screen-cart\n`,
    ],
  ])('counts %s', (_name, commands) => {
    expect(parseFlow(`appId: a\n---\n${commands}`).screenIds).toEqual(['screen-cart']);
  });

  it.each([
    ['a tap', `- tapOn:\n    id: 'screen-cart'\n`],
    ['an inline tap', `- tapOn: { id: 'screen-cart' }\n`],
    ['a tap after an assertion', `- assertVisible:\n    text: A\n- tapOn:\n    id: screen-cart\n`],
    ['a commented-out assertion', `# - assertVisible:\n#     id: 'screen-cart'\n`],
    ['a commented-out id', `- assertVisible:\n    text: A\n    # id: 'screen-cart'\n`],
    ['assertNotVisible', `- assertNotVisible:\n    id: 'screen-cart'\n`],
    ['a wait for absence', `- extendedWaitUntil:\n    notVisible:\n      id: 'screen-cart'\n`],
    ['a condition', `- runFlow:\n    when:\n      visible:\n        id: 'screen-cart'\n`],
    ['the anchor of another element', `- assertVisible:\n    below:\n      id: 'screen-cart'\n`],
  ])('does not count %s', (_name, commands) => {
    expect(parseFlow(`appId: a\n---\n${commands}`).screenIds).toEqual([]);
  });
});
