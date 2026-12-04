import type { AccentScaleName, NeutralScaleName } from './scales.ts';
import { createTheme, type Theme } from './theme.ts';

interface Pairing {
  id: string;
  label: string;
  neutral: NeutralScaleName;
  accent: AccentScaleName;
}

/** Each accent sits on the Radix grey tinted to match it. */
const pairings = [
  { id: 'indigo', label: 'Indigo', neutral: 'slate', accent: 'indigo' },
  { id: 'jade', label: 'Jade', neutral: 'sage', accent: 'jade' },
  { id: 'amber', label: 'Amber', neutral: 'sand', accent: 'amber' },
  { id: 'violet', label: 'Violet', neutral: 'mauve', accent: 'violet' },
] as const satisfies readonly Pairing[];

export type PresetId = (typeof pairings)[number]['id'];

function buildPair({ id, label, neutral, accent }: Pairing): [Theme, Theme] {
  return [
    createTheme({ name: `${id}-light`, label: `${label} light`, mode: 'light', neutral, accent }),
    createTheme({ name: `${id}-dark`, label: `${label} dark`, mode: 'dark', neutral, accent }),
  ];
}

/** The built-in themes, a light and a dark one for each pairing. `indigo` is the default. */
export const presetThemes: readonly Theme[] = pairings.flatMap(buildPair);

export const defaultLightTheme: Theme = createTheme({
  name: 'indigo-light',
  label: 'Indigo light',
  mode: 'light',
  neutral: 'slate',
  accent: 'indigo',
});

export const defaultDarkTheme: Theme = createTheme({
  name: 'indigo-dark',
  label: 'Indigo dark',
  mode: 'dark',
  neutral: 'slate',
  accent: 'indigo',
});
