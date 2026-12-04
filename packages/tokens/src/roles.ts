/** Every colour role. A component names a role, never a raw colour, and every theme defines them all. */
export const colorRoles = [
  'bg',
  'surface',
  'text',
  'textMuted',
  'border',
  'borderStrong',
  'focus',
  'primary',
  'primaryHover',
  'onPrimary',
  'secondary',
  'secondaryHover',
  'onSecondary',
  'danger',
  'dangerHover',
  'onDanger',
  'errorText',
  'neutralBg',
  'neutralText',
  'successBg',
  'successText',
  'warningBg',
  'warningText',
  'dangerBg',
  'dangerText',
  'infoBg',
  'infoText',
] as const;

export type ColorRole = (typeof colorRoles)[number];
export type ThemeColors = Readonly<Record<ColorRole, string>>;

export interface ContrastPair {
  foreground: ColorRole;
  background: ColorRole;
}

/** Text on its background. Each pair must reach 4.5:1. */
export const textPairs: readonly ContrastPair[] = [
  { foreground: 'text', background: 'bg' },
  { foreground: 'text', background: 'surface' },
  { foreground: 'textMuted', background: 'bg' },
  { foreground: 'textMuted', background: 'surface' },
  { foreground: 'onPrimary', background: 'primary' },
  { foreground: 'onPrimary', background: 'primaryHover' },
  { foreground: 'onSecondary', background: 'secondary' },
  { foreground: 'onSecondary', background: 'secondaryHover' },
  { foreground: 'onDanger', background: 'danger' },
  { foreground: 'onDanger', background: 'dangerHover' },
  { foreground: 'errorText', background: 'bg' },
  { foreground: 'errorText', background: 'surface' },
  { foreground: 'neutralText', background: 'neutralBg' },
  { foreground: 'successText', background: 'successBg' },
  { foreground: 'warningText', background: 'warningBg' },
  { foreground: 'dangerText', background: 'dangerBg' },
  { foreground: 'infoText', background: 'infoBg' },
];

/** A control boundary or focus ring on the page. Each pair must reach 3:1. */
export const uiPairs: readonly ContrastPair[] = [
  { foreground: 'borderStrong', background: 'bg' },
  { foreground: 'borderStrong', background: 'surface' },
  { foreground: 'focus', background: 'bg' },
  { foreground: 'focus', background: 'surface' },
];
