import { createAnimations } from '@tamagui/animations-css';
import { expect, it } from 'vitest';

import { createUiConfig } from './config.js';

const config = createUiConfig({ animations: createAnimations({}) });

it('defines the same colour roles in the light and dark themes', () => {
  expect(Object.keys(config.themes.dark).sort()).toEqual(Object.keys(config.themes.light).sort());
});

it('keeps colour roles out of the static tokens, so a theme change reaches every component', () => {
  const colorTokens = Object.keys(config.tokens.color);
  const themeRoles = new Set(Object.keys(config.themes.light));

  expect(colorTokens.filter((name) => themeRoles.has(name.replace(/^\$/, '')))).toEqual([]);
});
