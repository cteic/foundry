/** Sizes as plain numbers in CSS pixels, which are points on iOS and dp on Android. */

export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;

export const radius = { sm: 6, md: 12, full: 999 } as const;

export const fontSize = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 18,
  xl: 20,
  '2xl': 24,
  '3xl': 32,
  '4xl': 40,
} as const;

/** CSS font stacks. A native app maps these to fonts it has loaded. */
export const fontFamily = {
  sans: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  mono: "ui-monospace, 'SF Mono', Menlo, Consolas, monospace",
} as const;

export type SpaceName = keyof typeof space;
export type RadiusName = keyof typeof radius;
export type FontSizeName = keyof typeof fontSize;
export type FontFamilyName = keyof typeof fontFamily;
