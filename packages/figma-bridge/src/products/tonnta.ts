import { defineProduct } from './define.ts';

/**
 * Tonnta: Éirí (the default, dark) and An Cairt (light). Colours from its theme registry.
 * An Cairt's surface is white at 72% over its paper, flattened here to one hex colour.
 */
export const tonnta = defineProduct({
  id: 'tonnta',
  name: 'Tonnta',
  repo: 'cteic/tonnta',
  sourceFile: 'packages/web-shell/src/themes/registry.ts',
  themes: [
    {
      name: 'cairt',
      label: 'An Cairt',
      mode: 'light',
      neutral: 'sage',
      accent: 'crimson',
      source: {
        bg: '#eef2ec',
        surface: '#fafbfa',
        text: '#12333e',
        textMuted: '#2e5561',
        border: '#b9c9c2',
        primary: '#b8266b',
        onPrimary: '#ffffff',
        successText: '#2e7d6b',
        danger: '#b3401f',
        errorText: '#b3401f',
      },
    },
    {
      name: 'eiri',
      label: 'Éirí',
      mode: 'dark',
      neutral: 'slate',
      accent: 'amber',
      source: {
        bg: '#0b161e',
        surface: '#10222b',
        text: '#f2ede4',
        textMuted: '#d5d5c9',
        border: '#1f3a46',
        primary: '#e8a33d',
        onPrimary: '#0c1b22',
        successText: '#8fc1b5',
        danger: '#c4553b',
      },
    },
  ],
});
