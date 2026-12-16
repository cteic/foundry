import { defineProduct } from './define.ts';

/** The Krang work board. Colours from its page stylesheet. */
export const krang = defineProduct({
  id: 'krang',
  name: 'Krang',
  repo: 'cteic/krang',
  sourceFile: 'core/work/web.ts',
  themes: [
    {
      name: 'light',
      label: 'Light',
      mode: 'light',
      neutral: 'sand',
      accent: 'jade',
      source: {
        bg: '#fbfaf8',
        surface: '#ffffff',
        text: '#1d1c1a',
        textMuted: '#6b6862',
        border: '#e4e1da',
        primary: '#2f5d50',
        errorText: '#b3261e',
        dangerText: '#b3261e',
        warningText: '#b05a00',
      },
    },
    {
      name: 'dark',
      label: 'Dark',
      mode: 'dark',
      neutral: 'sand',
      accent: 'jade',
      source: {
        bg: '#161614',
        surface: '#1f1e1c',
        text: '#ecebe7',
        textMuted: '#a09c94',
        border: '#33312d',
        primary: '#8fc7b3',
        errorText: '#ff8a80',
        dangerText: '#ff8a80',
        warningText: '#ffb866',
      },
    },
  ],
});
