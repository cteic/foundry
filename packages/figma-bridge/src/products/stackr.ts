import { defineProduct } from './define.ts';

/**
 * Stackr: Terminal (the default, dark) and Light. Colours from the wallet's semantic set, which
 * mirrors the web design system. Terminal's muted text and border are white at 46% and 11% over
 * black, flattened to hex.
 */
export const stackr = defineProduct({
  id: 'stackr',
  name: 'Stackr',
  repo: 'cteic/stackr',
  sourceFile: 'packages/wallet-ui/src/theme/colors.ts',
  themes: [
    {
      name: 'light',
      label: 'Light',
      mode: 'light',
      neutral: 'gray',
      accent: 'iris',
      source: {
        bg: '#ffffff',
        surface: '#ffffff',
        text: '#090910',
        textMuted: '#72727c',
        border: '#e5e5e8',
        focus: '#4fa3ff',
        primary: '#161524',
        onPrimary: '#fafafa',
        secondary: '#f3f3f7',
        onSecondary: '#161524',
        danger: '#e7000b',
        onDanger: '#fafafa',
        errorText: '#e7000b',
        successText: '#009b28',
        warningText: '#e1a200',
      },
    },
    {
      name: 'terminal',
      label: 'Terminal',
      mode: 'dark',
      neutral: 'gray',
      accent: 'green',
      source: {
        bg: '#000000',
        surface: '#060606',
        text: '#e8e8e8',
        textMuted: '#757575',
        border: '#1c1c1c',
        focus: '#00d68f',
        primary: '#00d68f',
        onPrimary: '#000000',
        secondary: '#121212',
        onSecondary: '#e8e8e8',
        danger: '#ff5247',
        onDanger: '#ffffff',
        successText: '#00d68f',
        warningText: '#f5a623',
      },
    },
  ],
});
