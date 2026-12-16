import { describe, expect, it } from 'vitest';

import { buildBundle } from '../bundle.ts';
import { parseToPlugin } from './messages.ts';

describe('parseToPlugin', () => {
  it('accepts a sync with a bundle', () => {
    const bundle = buildBundle();
    expect(
      parseToPlugin({ type: 'sync', bundle, themeId: 'krang/light', shouldBuild: true })
    ).toEqual({
      type: 'sync',
      bundle,
      themeId: 'krang/light',
      shouldBuild: true,
    });
  });

  it('defaults a snapshot to exporting a picture', () => {
    expect(parseToPlugin({ type: 'snapshot' })).toEqual({
      type: 'snapshot',
      shouldExportPng: true,
    });
  });

  it.each([
    ['nothing', undefined],
    ['an unknown type', { type: 'delete-everything' }],
    ['a sync without a real bundle', { type: 'sync', bundle: {}, themeId: 'x' }],
    ['a code that is not text', { type: 'save-code', code: 42 }],
  ])('ignores %s', (_label, message) => {
    expect(parseToPlugin(message)).toBeUndefined();
  });
});
