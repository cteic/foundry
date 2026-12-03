import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

import { colors, type ColorRole } from './tokens.js';

const css = readFileSync(new URL('styles.css', import.meta.url), 'utf8');

const AA_TEXT = 4.5;
const AA_NON_TEXT = 3;

function readBlock(selector: string): string {
  const start = css.indexOf(`${selector} {`);
  if (start === -1) throw new Error(`No block for ${selector} in styles.css`);
  const end = css.indexOf('}', start);
  return css.slice(start, end);
}

function channel(hex: string, offset: number): number {
  const value = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  return 0.2126 * channel(hex, 1) + 0.7152 * channel(hex, 3) + 0.0722 * channel(hex, 5);
}

function contrast(first: string, second: string): number {
  const [light, dark] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05);
}

const textPairs: [ColorRole, ColorRole][] = [
  ['text', 'bg'],
  ['text', 'surface'],
  ['textMuted', 'bg'],
  ['textMuted', 'surface'],
  ['errorText', 'bg'],
  ['errorText', 'surface'],
  ['onPrimary', 'primary'],
  ['onPrimary', 'primaryHover'],
  ['onSecondary', 'secondary'],
  ['onSecondary', 'secondaryHover'],
  ['onDanger', 'danger'],
  ['onDanger', 'dangerHover'],
  ['text', 'secondary'],
  ['neutralText', 'neutralBg'],
  ['successText', 'successBg'],
  ['warningText', 'warningBg'],
  ['dangerText', 'dangerBg'],
  ['infoText', 'infoBg'],
];

const nonTextPairs: [ColorRole, ColorRole][] = [
  ['borderStrong', 'bg'],
  ['borderStrong', 'surface'],
  ['focus', 'bg'],
  ['focus', 'surface'],
  // A button inside a Notice shows its focus ring on the notice's tone background.
  ['focus', 'infoBg'],
  ['focus', 'successBg'],
  ['focus', 'warningBg'],
  ['focus', 'dangerBg'],
  // A RangeField's track and thumb, and a checked SegmentedControl option against the page.
  ['primary', 'bg'],
  ['primary', 'surface'],
];

it.each(
  Object.entries(colors).flatMap(([theme, tokens]) =>
    textPairs.map(([foreground, background]) => ({ theme, tokens, foreground, background }))
  )
)(
  'gives $foreground on $background at least 4.5:1 in the $theme theme',
  ({ tokens, foreground, background }) => {
    const ratio = contrast(tokens[foreground], tokens[background]);

    expect(ratio).toBeGreaterThanOrEqual(AA_TEXT);
  }
);

it.each(
  Object.entries(colors).flatMap(([theme, tokens]) =>
    nonTextPairs.map(([foreground, background]) => ({ theme, tokens, foreground, background }))
  )
)(
  'gives $foreground on $background at least 3:1 in the $theme theme',
  ({ tokens, foreground, background }) => {
    const ratio = contrast(tokens[foreground], tokens[background]);

    expect(ratio).toBeGreaterThanOrEqual(AA_NON_TEXT);
  }
);

it('gives the opt-in page root the theme background and text colour', () => {
  const root = readBlock('.cteic-root');

  expect(root).toContain('background: var(--cteic-color-bg);');
  expect(root).toContain('color: var(--cteic-color-text);');
});
