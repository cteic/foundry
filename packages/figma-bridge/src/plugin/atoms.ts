import type { ColorRole } from '@cteic/tokens';

import type { DrawVariant } from './component-set.ts';
import { bindRadius, fill, layout, stroke, text } from './draw.ts';

interface ButtonLook {
  background: ColorRole | null;
  foreground: ColorRole;
  border?: ColorRole;
}

/** The same colours as `.cteic-button--*` in @cteic/ui's stylesheet. */
const buttonLooks: Readonly<Record<string, ButtonLook>> = {
  primary: { background: 'primary', foreground: 'onPrimary' },
  secondary: { background: 'secondary', foreground: 'onSecondary', border: 'borderStrong' },
  ghost: { background: null, foreground: 'text' },
  danger: { background: 'danger', foreground: 'onDanger' },
};

/** The same colours as `.cteic-badge--*` in @cteic/ui's stylesheet. */
const badgeLooks: Readonly<Record<string, { background: ColorRole; foreground: ColorRole }>> = {
  neutral: { background: 'neutralBg', foreground: 'neutralText' },
  success: { background: 'successBg', foreground: 'successText' },
  warning: { background: 'warningBg', foreground: 'warningText' },
  danger: { background: 'dangerBg', foreground: 'dangerText' },
  info: { background: 'infoBg', foreground: 'infoText' },
};

const SMALL_HEIGHT = 32;
const MEDIUM_HEIGHT = 44;

export const drawButton: DrawVariant = (kit, { variant = 'primary', size = 'md' }) => {
  const look = buttonLooks[variant] ?? { background: 'primary', foreground: 'onPrimary' };
  const isSmall = size === 'sm';
  const component = figma.createComponent();
  layout(kit, component, {
    direction: 'HORIZONTAL',
    gap: 'sm',
    padX: isSmall ? 'sm' : 'md',
    padY: isSmall ? 'xs' : 'sm',
  });
  component.primaryAxisAlignItems = 'CENTER';
  component.minHeight = isSmall ? SMALL_HEIGHT : MEDIUM_HEIGHT;
  bindRadius(kit, component, 'sm');
  fill(kit, component, look.background);
  if (look.border !== undefined) {
    stroke(kit, component, look.border);
  }
  const label = text(kit, {
    characters: 'Save changes',
    role: look.foreground,
    size: isSmall ? 'sm' : 'md',
    font: 'bold',
  });
  component.appendChild(label);
  return { component, texts: { label } };
};

export const drawBadge: DrawVariant = (kit, { tone = 'neutral' }) => {
  const component = figma.createComponent();
  layout(kit, component, { direction: 'HORIZONTAL', padX: 'sm' });
  component.paddingTop = 2;
  component.paddingBottom = 2;
  bindRadius(kit, component, 'full');
  const look = badgeLooks[tone] ?? { background: 'neutralBg', foreground: 'neutralText' };
  fill(kit, component, look.background);
  const label = text(kit, {
    characters: 'Synced',
    role: look.foreground,
    size: 'sm',
    font: 'bold',
  });
  component.appendChild(label);
  return { component, texts: { label } };
};

export const drawMonoValue: DrawVariant = (kit) => {
  const component = figma.createComponent();
  layout(kit, component, { direction: 'HORIZONTAL' });
  const value = text(kit, { characters: '0x71c7…a9f3', role: 'text', size: 'sm', font: 'mono' });
  component.appendChild(value);
  return { component, texts: { value } };
};
