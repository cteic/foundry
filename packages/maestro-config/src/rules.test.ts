import { describe, expect, it } from 'vitest';

import type { Flow } from './flow.ts';
import { checkFlow } from './rules.ts';

const GOOD: Flow = {
  appId: 'com.example.app',
  tags: ['pr'],
  header: ['Maestro E2E: checkout', 'Source feature: app/checkout.feature'],
  sourceFeatures: ['app/checkout.feature'],
  screenIds: ['screen-checkout'],
};

const allExist = { featureExists: () => true };

function rulesBroken(flow: Flow, context = allExist): string[] {
  return checkFlow(flow, context).map((problem) => problem.rule);
}

describe('checkFlow', () => {
  it('passes a flow that follows every convention', () => {
    expect(rulesBroken(GOOD)).toEqual([]);
  });

  it('requires an appId', () => {
    expect(rulesBroken({ ...GOOD, appId: null })).toEqual(['app-id']);
  });

  it('requires a header comment', () => {
    expect(rulesBroken({ ...GOOD, header: [] })).toEqual(['header']);
  });

  it('requires a source feature', () => {
    expect(rulesBroken({ ...GOOD, sourceFeatures: [] })).toEqual(['source-feature']);
  });

  it('lets a smoke flow skip the source feature', () => {
    expect(rulesBroken({ ...GOOD, sourceFeatures: [], tags: ['smoke', 'pr'] })).toEqual([]);
  });

  it('reports each source feature that does not exist', () => {
    const flow = { ...GOOD, sourceFeatures: ['a.feature', 'b.feature'] };
    const context = { featureExists: (path: string) => path === 'a.feature' };

    expect(checkFlow(flow, context)).toEqual([
      {
        rule: 'feature-exists',
        message: 'Source feature b.feature does not exist. Fix the path or remove the line.',
      },
    ]);
  });

  it('requires a screen-level assertion', () => {
    expect(rulesBroken({ ...GOOD, screenIds: [] })).toEqual(['screen-assertion']);
  });

  it('requires a tag that tells CI when to run the flow', () => {
    expect(rulesBroken({ ...GOOD, tags: ['smoke'], sourceFeatures: [] })).toEqual(['run-tag']);
  });
});
