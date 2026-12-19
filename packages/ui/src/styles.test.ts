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

const SCROLLBAR_SELECTORS = [
  '.cteic-root,\n.cteic-root *,\n.cteic-scrollbar',
  '.cteic-root::-webkit-scrollbar,\n.cteic-root *::-webkit-scrollbar,\n.cteic-scrollbar::-webkit-scrollbar',
  '.cteic-root::-webkit-scrollbar-track,\n.cteic-root *::-webkit-scrollbar-track,\n.cteic-scrollbar::-webkit-scrollbar-track',
  '.cteic-root::-webkit-scrollbar-thumb,\n.cteic-root *::-webkit-scrollbar-thumb,\n.cteic-scrollbar::-webkit-scrollbar-thumb',
  '.cteic-root::-webkit-scrollbar-thumb:hover,\n.cteic-root *::-webkit-scrollbar-thumb:hover,\n.cteic-scrollbar::-webkit-scrollbar-thumb:hover',
  '.cteic-root::-webkit-scrollbar-corner,\n.cteic-root *::-webkit-scrollbar-corner,\n.cteic-scrollbar::-webkit-scrollbar-corner',
];

it('styles standard and WebKit scrollbars under .cteic-root and .cteic-scrollbar', () => {
  const standard = readBlock('.cteic-root,\n.cteic-root *,\n.cteic-scrollbar');
  expect(standard).toContain('scrollbar-width: thin;');
  expect(standard).toContain('scrollbar-color: var(--cteic-color-border-strong) transparent;');

  const webkit = readBlock(
    '.cteic-root::-webkit-scrollbar,\n.cteic-root *::-webkit-scrollbar,\n.cteic-scrollbar::-webkit-scrollbar'
  );
  expect(webkit).toContain('width: 8px;');
  expect(webkit).toContain('height: 8px;');

  const track = readBlock(
    '.cteic-root::-webkit-scrollbar-track,\n.cteic-root *::-webkit-scrollbar-track,\n.cteic-scrollbar::-webkit-scrollbar-track'
  );
  expect(track).toContain('background: transparent;');

  const thumb = readBlock(
    '.cteic-root::-webkit-scrollbar-thumb,\n.cteic-root *::-webkit-scrollbar-thumb,\n.cteic-scrollbar::-webkit-scrollbar-thumb'
  );
  expect(thumb).toContain('background-color: var(--cteic-color-border);');
  expect(thumb).toContain('border-radius: var(--cteic-radius-full);');
  expect(thumb).toContain('border: 2px solid transparent;');
  expect(thumb).toContain('background-clip: content-box;');

  const thumbHover = readBlock(
    '.cteic-root::-webkit-scrollbar-thumb:hover,\n.cteic-root *::-webkit-scrollbar-thumb:hover,\n.cteic-scrollbar::-webkit-scrollbar-thumb:hover'
  );
  expect(thumbHover).toContain('background-color: var(--cteic-color-border-strong);');

  const corner = readBlock(
    '.cteic-root::-webkit-scrollbar-corner,\n.cteic-root *::-webkit-scrollbar-corner,\n.cteic-scrollbar::-webkit-scrollbar-corner'
  );
  expect(corner).toContain('background: transparent;');
});

it('uses only --cteic-* tokens for scrollbar colours and radii', () => {
  const declaredTokens = new Set(
    [...css.matchAll(/(--cteic-[a-z-]+)\s*:/g)].map(([, name]) => name)
  );
  const scrollbarBlocks = SCROLLBAR_SELECTORS.map(readBlock).join('\n');

  const referencedVars = [...scrollbarBlocks.matchAll(/var\(([^)]+)\)/g)].map(([, name]) =>
    (name ?? '').trim()
  );
  expect(referencedVars.length).toBeGreaterThan(0);
  for (const token of referencedVars) {
    expect(token).toMatch(/^--cteic-/);
    expect(declaredTokens.has(token)).toBe(true);
  }

  expect(scrollbarBlocks).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  expect(scrollbarBlocks).not.toMatch(/\b(?:rgb|rgba|hsl|hsla|oklch)\(/i);
});
