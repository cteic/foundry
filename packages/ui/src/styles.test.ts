import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const css = readFileSync(new URL('styles.css', import.meta.url), 'utf8');

const AA_TEXT = 4.5;
const AA_NON_TEXT = 3;

function readBlock(selector: string): string {
  const start = css.indexOf(`${selector} {`);
  if (start === -1) throw new Error(`No block for ${selector} in styles.css`);
  const end = css.indexOf('}', start);
  return css.slice(start, end);
}

function readTokens(block: string): Map<string, string> {
  const tokens = new Map<string, string>();
  for (const match of block.matchAll(/(--cteic-color-[a-z-]+):\s*(#[0-9a-f]{6});/g)) {
    const [, name, value] = match;
    if (name !== undefined && value !== undefined) tokens.set(name, value);
  }
  return tokens;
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

function tokenValue(tokens: Map<string, string>, name: string): string {
  const value = tokens.get(`--cteic-color-${name}`);
  if (value === undefined) throw new Error(`Missing token --cteic-color-${name}`);
  return value;
}

const textPairs: [string, string][] = [
  ['text', 'bg'],
  ['text', 'surface'],
  ['text-muted', 'bg'],
  ['text-muted', 'surface'],
  ['error-text', 'bg'],
  ['error-text', 'surface'],
  ['on-primary', 'primary'],
  ['on-primary', 'primary-hover'],
  ['on-secondary', 'secondary'],
  ['on-secondary', 'secondary-hover'],
  ['on-danger', 'danger'],
  ['on-danger', 'danger-hover'],
  ['text', 'secondary'],
  ['neutral-text', 'neutral-bg'],
  ['success-text', 'success-bg'],
  ['warning-text', 'warning-bg'],
  ['danger-text', 'danger-bg'],
  ['info-text', 'info-bg'],
];

const nonTextPairs: [string, string][] = [
  ['border-strong', 'bg'],
  ['border-strong', 'surface'],
  ['focus', 'bg'],
  ['focus', 'surface'],
];

const themes = {
  light: readTokens(readBlock(":root,\n[data-cteic-theme='light']")),
  dark: readTokens(readBlock("[data-cteic-theme='dark']")),
};

it.each(
  Object.entries(themes).flatMap(([theme, tokens]) =>
    textPairs.map(([foreground, background]) => ({ theme, tokens, foreground, background }))
  )
)(
  'gives $foreground on $background at least 4.5:1 in the $theme theme',
  ({ tokens, foreground, background }) => {
    const ratio = contrast(tokenValue(tokens, foreground), tokenValue(tokens, background));

    expect(ratio).toBeGreaterThanOrEqual(AA_TEXT);
  }
);

it.each(
  Object.entries(themes).flatMap(([theme, tokens]) =>
    nonTextPairs.map(([foreground, background]) => ({ theme, tokens, foreground, background }))
  )
)(
  'gives $foreground on $background at least 3:1 in the $theme theme',
  ({ tokens, foreground, background }) => {
    const ratio = contrast(tokenValue(tokens, foreground), tokenValue(tokens, background));

    expect(ratio).toBeGreaterThanOrEqual(AA_NON_TEXT);
  }
);

it('uses the same dark tokens for the system preference and the explicit attribute', () => {
  const fromSystem = readTokens(readBlock(":root:not([data-cteic-theme='light'])"));

  expect([...fromSystem.entries()]).toEqual([...themes.dark.entries()]);
});

it('defines every light colour token in the dark theme too', () => {
  expect([...themes.dark.keys()].sort()).toEqual([...themes.light.keys()].sort());
});

it('gives the opt-in page root the theme background and text colour', () => {
  const root = readBlock('.cteic-root');

  expect(root).toContain('background: var(--cteic-color-bg);');
  expect(root).toContain('color: var(--cteic-color-text);');
});
