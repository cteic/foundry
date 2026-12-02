// Compiled by `pnpm typecheck` against Tamagui's own types. @tamagui/web is a dev dependency of this
// private fixture only: @cteic/ui does not depend on Tamagui.
import { createTamagui, createTokens } from '@tamagui/web';

import { colors, fontSize, radius, space } from '@cteic/ui/tokens';

const tokens = createTokens({
  color: colors.light,
  space,
  size: space,
  radius,
  zIndex: { base: 0, overlay: 10 },
});

export const config = createTamagui({
  tokens,
  themes: {
    light: colors.light,
    dark: colors.dark,
  },
});

export const bodyFontSize: number = fontSize.md;
