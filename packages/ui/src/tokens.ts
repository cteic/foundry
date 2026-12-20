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
    bg: '#ffffff',
    surface: '#f6f7f9',
    text: '#111827',
    textMuted: '#4b5563',
    border: '#e5e7eb',
    borderStrong: '#6b7280',
    focus: '#1d4ed8',
    primary: '#1d4ed8',
    primaryHover: '#1e40af',
    onPrimary: '#ffffff',
    secondary: '#f3f4f6',
    secondaryHover: '#e5e7eb',
    onSecondary: '#111827',
    danger: '#b91c1c',
    dangerHover: '#991b1b',
    onDanger: '#ffffff',
    errorText: '#b91c1c',
    neutralBg: '#f3f4f6',
    neutralText: '#374151',
    successBg: '#dcfce7',
    successText: '#166534',
    warningBg: '#fef3c7',
    warningText: '#92400e',
    dangerBg: '#fee2e2',
    dangerText: '#991b1b',
    infoBg: '#dbeafe',
    infoText: '#1e40af',
    accent: '#1d4ed8',
    onAccent: '#ffffff',
    accentBg: '#dfe6fa',
    accentText: '#1d4ed8',
    link: '#1d4ed8',
    textFaint: '#818892',
    recess: '#f3f3f4',
    scrim: '#00000066',
  },
  dark: {
    bg: '#0b0f17',
    surface: '#111827',
    text: '#f3f4f6',
    textMuted: '#9ca3af',
    border: '#1f2937',
    borderStrong: '#6b7280',
    focus: '#93c5fd',
    primary: '#60a5fa',
    primaryHover: '#93c5fd',
    onPrimary: '#0b0f17',
    secondary: '#1f2937',
    secondaryHover: '#374151',
    onSecondary: '#f3f4f6',
    danger: '#f87171',
    dangerHover: '#fca5a5',
    onDanger: '#0b0f17',
    errorText: '#fca5a5',
    neutralBg: '#1f2937',
    neutralText: '#e5e7eb',
    successBg: '#14532d',
    successText: '#bbf7d0',
    warningBg: '#78350f',
    warningText: '#fde68a',
    dangerBg: '#7f1d1d',
    dangerText: '#fecaca',
    infoBg: '#1e3a8a',
    infoText: '#bfdbfe',
    accent: '#60a5fa',
    onAccent: '#0b0f17',
    accentBg: '#1e3049',
    accentText: '#60a5fa',
    link: '#60a5fa',
    textFaint: '#626872',
    recess: '#080b10',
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
