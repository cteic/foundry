import { defaultDarkTheme, defaultLightTheme, toCss, type Theme } from '@cteic/tokens';

/**
 * The theme half of `@cteic/ui/styles.css`: every colour role as a `--cteic-color-*` custom
 * property, written by `toCss` from `@cteic/tokens`. The themes are renamed `light` and `dark`, so
 * `data-cteic-theme="light"` and `data-cteic-theme="dark"` keep working. @cteic/ui holds no
 * colour of its own.
 */
export function themeCss(light: Theme = defaultLightTheme, dark: Theme = defaultDarkTheme): string {
  return toCss([
    { ...light, name: 'light' },
    { ...dark, name: 'dark' },
  ]);
}
