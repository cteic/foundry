import { createAnimations } from '@tamagui/animations-css';
import type * as TamaguiCore from '@tamagui/core';
import { expect, it, vi } from 'vitest';

import { createUiConfig } from './config.js';

vi.mock('@tamagui/core', async (importOriginal) => ({
  ...(await importOriginal<typeof TamaguiCore>()),
  isWeb: false,
  isAndroid: true,
}));

const config = createUiConfig({ animations: createAnimations({}) });

it('uses fonts Android has, not iOS or CSS font names', () => {
  expect(config.fonts.body.family).toBe('sans-serif');
  expect(config.fonts.mono.family).toBe('monospace');
});

it('maps the semibold weight the components use to a heavier Android font', () => {
  expect(config.fonts.body.face?.[600]?.normal).toBe('sans-serif-medium');
  expect(config.fonts.body.face?.[400]?.normal).toBe('sans-serif');
});
