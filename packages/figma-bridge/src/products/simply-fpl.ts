import { defineProduct } from './define.ts';

/**
 * Simply FPL: Quiet (light) and Bold (dark). Colours from its colour tokens and theme options.
 * Bold's muted text and border are white at 72% and 12% over its ink, flattened to hex.
 */
export const simplyFpl = defineProduct({
  id: 'simply-fpl',
  name: 'Simply FPL',
  repo: 'cteic/simply-fpl',
  sourceFile: 'packages/ui/src/theme/colors.ts',
  themes: [
    {
      name: 'quiet',
      label: 'Quiet',
      mode: 'light',
      neutral: 'olive',
      accent: 'teal',
      source: {
        bg: '#f6f7f4',
        surface: '#ffffff',
        text: '#15201a',
        textMuted: '#566055',
        border: '#e2e4dc',
        primary: '#0f766e',
        primaryHover: '#115e59',
        onPrimary: '#ffffff',
        danger: '#c2333b',
        errorText: '#c2333b',
        successText: '#15803d',
        successBg: '#eaf7ee',
        dangerText: '#c2333b',
        dangerBg: '#fbebec',
        warningText: '#b45309',
        warningBg: '#fffbeb',
        infoText: '#2563eb',
        infoBg: '#eff6ff',
      },
    },
    {
      name: 'bold',
      label: 'Bold',
      mode: 'dark',
      neutral: 'olive',
      accent: 'teal',
      source: {
        bg: '#0e0e0c',
        surface: '#1b1b17',
        text: '#ffffff',
        textMuted: '#bbbbbb',
        border: '#2b2b29',
        primary: '#5eead4',
      },
    },
  ],
});
