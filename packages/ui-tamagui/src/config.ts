import { createFont, createTamagui, createTokens } from '@tamagui/core';

import {
  defaultDarkTheme,
  defaultLightTheme,
  fontFamily,
  fontSize,
  presetThemes,
  radius,
  space,
  type Theme,
} from '@cteic/tokens';

type AnimationDriver = NonNullable<Parameters<typeof createTamagui>[0]['animations']>;

export interface UiConfigOptions {
  /** The animation driver for this platform: the CSS driver on web, a native driver in an app. */
  animations: AnimationDriver;
  /** The font family for body text. A native app passes the name of a font it has loaded. */
  bodyFontFamily?: string | undefined;
  /** The font family for hashes, addresses and IDs. A native app passes a font such as `Menlo`. */
  monoFontFamily?: string | undefined;
  /**
   * The themes named `light` and `dark`, which components use by default. Build them with
   * `createTheme` from `@cteic/tokens` to match a brand. Defaults to the indigo pair.
   */
  themes?: { light: Theme; dark: Theme } | undefined;
}

/**
 * Every built-in theme by its own name, such as `jade-dark`, plus the chosen pair as `light` and
 * `dark`. Each is a flat map of colour roles, the shape Tamagui expects.
 */
function buildThemes(pair: { light: Theme; dark: Theme }) {
  const named = Object.fromEntries(presetThemes.map((theme) => [theme.name, theme.colors]));
  return { ...named, light: pair.light.colors, dark: pair.dark.colors };
}

/**
 * Colour roles live in the themes only. A colour token with the same name would win over the theme
 * value, and the dark theme would never apply.
 */
const tokens = createTokens({
  space,
  // 44 matches the larger target size WCAG gives at level AAA. 32 clears the 24 that AA requires.
  size: { ...space, controlSm: 32, controlMd: 44 },
  radius,
  zIndex: { base: 0, overlay: 10 },
});

function createUiFont(family: string) {
  return createFont({
    family,
    size: fontSize,
    lineHeight: { sm: '1.4', md: '1.5', lg: '1.5' },
    weight: { sm: '400', md: '400', lg: '600' },
    letterSpacing: { sm: 0, md: 0, lg: 0 },
  });
}

/** Builds the Tamagui config from the design tokens. Each app calls it once with its driver. */
export function createUiConfig({
  animations,
  bodyFontFamily = fontFamily.sans,
  monoFontFamily = fontFamily.mono,
  themes = { light: defaultLightTheme, dark: defaultDarkTheme },
}: UiConfigOptions) {
  return createTamagui({
    animations,
    fonts: { body: createUiFont(bodyFontFamily), mono: createUiFont(monoFontFamily) },
    tokens,
    themes: buildThemes(themes),
    media: {
      hoverable: { hover: 'hover' },
      reduceMotion: { prefersReducedMotion: 'reduce' },
    },
    settings: { defaultFont: 'body' },
  });
}

export type UiConfig = ReturnType<typeof createUiConfig>;

declare module '@tamagui/core' {
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  interface TamaguiCustomConfig extends UiConfig {}
}
