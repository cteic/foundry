import { describe, expect, it } from 'vitest';

import { colorRoles } from '@cteic/tokens';

import { buildBundle } from '../bundle.ts';
import { hexToRgb, planVariables, rgbToHex, toKebab } from './variable-plan.ts';

const bundle = buildBundle();

describe('planVariables', () => {
  const plan = planVariables(bundle, 'tonnta/eiri');

  it('holds every role of every theme in the palette', () => {
    expect(plan.palette).toHaveLength(bundle.themes.length * colorRoles.length);
    expect(plan.palette).toContainEqual({ name: 'tonnta/eiri/primary', hex: '#e8a33d' });
  });

  it('points each role at the active theme', () => {
    expect(plan.roles).toHaveLength(colorRoles.length);
    expect(plan.roles).toContainEqual({
      name: 'color/textMuted',
      aliasOf: 'tonnta/eiri/textMuted',
      css: 'var(--cteic-color-text-muted)',
    });
  });

  it('names sizes as the CSS does and scopes them', () => {
    expect(plan.numbers).toContainEqual({
      name: 'space/md',
      value: 16,
      scopes: ['GAP', 'WIDTH_HEIGHT'],
      css: 'var(--cteic-space-md)',
    });
    expect(plan.numbers.find((item) => item.name === 'font-size/sm')?.css).toBe(
      'var(--cteic-font-size-sm)'
    );
  });

  it('switching theme changes only the role aliases', () => {
    const other = planVariables(bundle, 'stackr/terminal');
    expect(other.palette).toEqual(plan.palette);
    expect(other.numbers).toEqual(plan.numbers);
    expect(other.roles[0]?.aliasOf).toBe('stackr/terminal/bg');
  });

  it('refuses a theme the bundle does not have', () => {
    expect(() => planVariables(bundle, 'nope/none')).toThrow('No theme "nope/none"');
  });
});

describe('colour helpers', () => {
  it('turns roles into the CSS spelling', () => {
    expect(toKebab('onPrimary')).toBe('on-primary');
    expect(toKebab('bg')).toBe('bg');
  });

  it.each(['#000000', '#ffffff', '#2f5d50', '#e8a33d'])('round-trips %s', (hex) => {
    expect(rgbToHex(hexToRgb(hex))).toBe(hex);
  });

  it('reads short hex', () => {
    expect(hexToRgb('#fff')).toEqual({ r: 1, g: 1, b: 1 });
  });
});
