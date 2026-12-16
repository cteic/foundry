import { colorRoles, type ColorRole } from '@cteic/tokens';

import type { Bundle } from '../bundle.ts';

export const PALETTE_COLLECTION = 'Foundry palette';
export const ROLE_COLLECTION = 'Foundry';

/** A raw colour for one product theme. Hidden from pickers: designers pick roles, not these. */
export interface PaletteVariable {
  name: string;
  hex: string;
}

/** A role a component binds to. It points at the active theme's palette colour. */
export interface RoleVariable {
  name: string;
  aliasOf: string;
  css: string;
}

export interface NumberVariable {
  name: string;
  value: number;
  scopes: readonly VariableScope[];
  css: string;
}

export interface VariablePlan {
  palette: readonly PaletteVariable[];
  roles: readonly RoleVariable[];
  numbers: readonly NumberVariable[];
}

/** `textMuted` to `text-muted`, the spelling @cteic/ui's CSS uses. */
export function toKebab(name: string): string {
  return name.replaceAll(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}

export function paletteName(themeId: string, role: ColorRole): string {
  return `${themeId}/${role}`;
}

export function roleName(role: ColorRole): string {
  return `color/${role}`;
}

function numbers(
  group: string,
  scale: Readonly<Record<string, number>>,
  scopes: readonly VariableScope[]
): NumberVariable[] {
  return Object.entries(scale).map(([name, value]) => ({
    name: `${group}/${name}`,
    value,
    scopes,
    css: `var(--cteic-${group}-${name})`,
  }));
}

/**
 * Two tiers, the usual shape of a token system. The palette holds every product's raw colours.
 * The roles (`color/primary`) are what components use, and they alias one theme at a time, so
 * switching the theme re-points 27 aliases and the whole file follows. This works on Figma's
 * free plan, which has no variable modes.
 */
export function planVariables(bundle: Bundle, activeThemeId: string): VariablePlan {
  const active = bundle.themes.find((theme) => theme.id === activeThemeId);
  if (active === undefined) {
    throw new Error(`No theme "${activeThemeId}" in the bundle`);
  }
  const { space, radius, fontSize } = bundle.foundations;
  return {
    palette: bundle.themes.flatMap((theme) =>
      colorRoles.map((role) => ({ name: paletteName(theme.id, role), hex: theme.colors[role] }))
    ),
    roles: colorRoles.map((role) => ({
      name: roleName(role),
      aliasOf: paletteName(active.id, role),
      css: `var(--cteic-color-${toKebab(role)})`,
    })),
    numbers: [
      ...numbers('space', space, ['GAP', 'WIDTH_HEIGHT']),
      ...numbers('radius', radius, ['CORNER_RADIUS']),
      ...numbers('font-size', fontSize, ['FONT_SIZE']),
    ],
  };
}

/** A hex colour as Figma's 0 to 1 channels. */
export function hexToRgb(hex: string): RGB {
  const value = hex.replace('#', '');
  const full =
    value.length === 3 ? value.replaceAll(/[0-9a-f]/gi, (digit) => digit + digit) : value;
  const channel = (index: number) => Number.parseInt(full.slice(index, index + 2), 16) / 255;
  return { r: channel(0), g: channel(2), b: channel(4) };
}

export function rgbToHex({ r, g, b }: RGB): string {
  const byte = (channel: number) =>
    Math.round(channel * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${byte(r)}${byte(g)}${byte(b)}`;
}
