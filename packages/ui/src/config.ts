import { createFont, createTamagui, createTokens, isAndroid, isWeb } from '@tamagui/core';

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
  /** The font family for body text. Defaults to the platform's own font. Pass a font the app loaded. */
  bodyFontFamily?: string | undefined;
  /** The font family for hashes, addresses and IDs. Defaults to the platform's monospace font. */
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

interface FontFamilies {
  body: string;
  mono: string;
}

/**
 * Fonts that exist on each platform: CSS stacks on the web, built-in fonts on native. A name that
 * a platform lacks falls back to a plain face and drops bold, so each platform gets its own.
 */
function platformFonts(): FontFamilies {
  if (isWeb) {
    return { body: fontFamily.sans, mono: fontFamily.mono };
  }
  if (isAndroid) {
    return { body: 'sans-serif', mono: 'monospace' };
  }
  return { body: 'System', mono: 'Menlo' };
}

/**
 * Android picks a font file by name and ignores the weight, so each weight needs its own family.
 * The components use 400 and 600. Android's built-in fonts have no 600, so 600 and 700 use
 * medium, which still reads clearly heavier than regular. iOS and the web ignore this map.
 */
const ANDROID_BODY_FACES = {
  400: { normal: 'sans-serif' },
  500: { normal: 'sans-serif-medium' },
  600: { normal: 'sans-serif-medium' },
  700: { normal: 'sans-serif-medium' },
};

function createUiFont(family: string) {
  const isAndroidSans = isAndroid && family === 'sans-serif';
  return createFont({
    family,
    ...(isAndroidSans ? { face: ANDROID_BODY_FACES } : {}),
    size: fontSize,
    lineHeight: { sm: '1.4', md: '1.5', lg: '1.5' },
    weight: { sm: '400', md: '400', lg: '600' },
    letterSpacing: { sm: 0, md: 0, lg: 0 },
  });
}

/** Builds the Tamagui config from the design tokens. Each app calls it once with its driver. */
export function createUiConfig({
  animations,
  bodyFontFamily = platformFonts().body,
  monoFontFamily = platformFonts().mono,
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
