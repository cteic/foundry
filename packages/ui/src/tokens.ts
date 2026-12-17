/**
 * The design tokens, as plain typed data. Colours come from `@cteic/tokens`. The scales below must
 * match styles.css, and `tokens.test.ts` fails on any drift. Lengths are numbers in CSS pixels, so
 * a React Native or Tamagui app can use them as they are. styles.css writes them as rem (px / 16).
 */

import { defaultDarkTheme, defaultLightTheme, type ThemeColors } from '@cteic/tokens';

/** Every colour role, from `@cteic/tokens`. Each theme defines every role. */
export type { ColorRole } from '@cteic/tokens';

export type ColorTheme = ThemeColors;
export type ThemeName = 'light' | 'dark';

/**
 * The default light and dark colours. @cteic/ui owns no colours: these are the default themes of
 * `@cteic/tokens`, the same values `styles.css` ships.
 */
export const colors: Readonly<Record<ThemeName, Readonly<ColorTheme>>> = {
  light: defaultLightTheme.colors,
  dark: defaultDarkTheme.colors,
};

export type SpaceScale = Record<'xs' | 'sm' | 'md' | 'lg' | 'xl', number>;

export const space: Readonly<SpaceScale> = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 };

export type RadiusScale = Record<'sm' | 'md' | 'full', number>;

export const radius: Readonly<RadiusScale> = { sm: 6, md: 12, full: 999 };

export type FontSizeScale = Record<'sm' | 'md' | 'lg', number>;

export const fontSize: Readonly<FontSizeScale> = { sm: 14, md: 16, lg: 18 };

/** CSS font stacks. A native app maps these to its own loaded fonts. */
export type FontFamilies = Record<'sans' | 'mono', string>;

export const fontFamily: Readonly<FontFamilies> = {
  sans: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  mono: "ui-monospace, 'SF Mono', Menlo, Consolas, monospace",
};

/** Milliseconds. */
export type Durations = Record<'base', number>;

export const duration: Readonly<Durations> = { base: 150 };
