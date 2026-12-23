/**
 * The design tokens, as plain typed data. This file is the single source of truth: styles.css
 * must match it, and `tokens.test.ts` fails on any drift. Lengths are numbers in CSS pixels, so a
 * React Native or Tamagui app can use them as they are. styles.css writes them as rem (px / 16).
 */

/** Every colour role. Each theme defines every role. */
export type ColorRole =
  | 'bg'
  | 'surface'
  | 'text'
  | 'textMuted'
  | 'border'
  | 'borderStrong'
  | 'focus'
  | 'primary'
  | 'primaryHover'
  | 'onPrimary'
  | 'secondary'
  | 'secondaryHover'
  | 'onSecondary'
  | 'danger'
  | 'dangerHover'
  | 'onDanger'
  | 'errorText'
  | 'neutralBg'
  | 'neutralText'
  | 'successBg'
  | 'successText'
  | 'warningBg'
  | 'warningText'
  | 'dangerBg'
  | 'dangerText'
  | 'infoBg'
  | 'infoText'
  | 'accent'
  | 'onAccent'
  | 'accentBg'
  | 'accentText'
  | 'link'
  | 'textFaint'
  | 'recess'
  | 'scrim';

export type ColorTheme = Record<ColorRole, string>;
export type ThemeName = 'light' | 'dark';

export const colors: Readonly<Record<ThemeName, Readonly<ColorTheme>>> = {
  light: {
    bg: '#fcfcfd',
    surface: '#f9f9fb',
    text: '#1c2024',
    textMuted: '#60646c',
    border: '#d9d9e0',
    borderStrong: '#8b8d98',
    focus: '#3e63dd',
    primary: '#3e63dd',
    primaryHover: '#3358d4',
    onPrimary: '#ffffff',
    secondary: '#f0f0f3',
    secondaryHover: '#e8e8ec',
    onSecondary: '#1c2024',
    danger: '#ce2c31',
    dangerHover: '#641723',
    onDanger: '#ffffff',
    errorText: '#ce2c31',
    neutralBg: '#f0f0f3',
    neutralText: '#60646c',
    successBg: '#e6f6eb',
    successText: '#193b2d',
    warningBg: '#fff7c2',
    warningText: '#4f3422',
    dangerBg: '#feebec',
    dangerText: '#ce2c31',
    infoBg: '#e6f4fe',
    infoText: '#113264',
    accent: '#3e63dd',
    onAccent: '#ffffff',
    accentBg: '#e1e7f9',
    accentText: '#3b5ccb',
    link: '#3e63dd',
    textFaint: '#878a90',
    recess: '#f1f1f2',
    scrim: '#00000066',
  },
  dark: {
    bg: '#111113',
    surface: '#18191b',
    text: '#edeef0',
    textMuted: '#b0b4ba',
    border: '#363a3f',
    borderStrong: '#696e77',
    focus: '#3e63dd',
    primary: '#9eb1ff',
    primaryHover: '#d6e1ff',
    onPrimary: '#111113',
    secondary: '#212225',
    secondaryHover: '#272a2d',
    onSecondary: '#edeef0',
    danger: '#e5484d',
    dangerHover: '#ec5d5e',
    onDanger: '#111113',
    errorText: '#ff9592',
    neutralBg: '#212225',
    neutralText: '#b0b4ba',
    successBg: '#132d21',
    successText: '#3dd68c',
    warningBg: '#302008',
    warningText: '#ffca16',
    dangerBg: '#3b1219',
    dangerText: '#ff9592',
    infoBg: '#0d2847',
    infoText: '#70b8ff',
    accent: '#9eb1ff',
    onAccent: '#111113',
    accentBg: '#303447',
    accentText: '#9eb1ff',
    link: '#9eb1ff',
    textFaint: '#686b6f',
    recess: '#0c0c0d',
    scrim: '#00000099',
  },
};

export type SpaceScale = Record<'xs' | 'sm' | 'md' | 'lg' | 'xl', number>;

export const space: Readonly<SpaceScale> = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 };

export type RadiusScale = Record<'sm' | 'md' | 'full', number>;

export const radius: Readonly<RadiusScale> = { sm: 6, md: 12, full: 999 };

export type FontSizeScale = Record<
  'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl',
  number
>;

export const fontSize: Readonly<FontSizeScale> = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 18,
  xl: 20,
  '2xl': 24,
  '3xl': 32,
  '4xl': 40,
};

/** CSS font stacks. A native app maps these to its own loaded fonts. */
export type FontFamilies = Record<'sans' | 'mono', string>;

export const fontFamily: Readonly<FontFamilies> = {
  sans: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  mono: "ui-monospace, 'SF Mono', Menlo, Consolas, monospace",
};

/** Milliseconds. */
export type Durations = Record<'base', number>;

export const duration: Readonly<Durations> = { base: 150 };
