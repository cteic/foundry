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
  ['onAccent', 'accent'],
  ['accentText', 'accentBg'],
  ['accentText', 'surface'],
  ['link', 'bg'],
  ['link', 'surface'],
  ['textMuted', 'recess'],
  ['text', 'recess'],
];

const nonTextPairs: [ColorRole, ColorRole][] = [
  ['borderStrong', 'bg'],
  ['borderStrong', 'surface'],
  ['focus', 'bg'],
  ['focus', 'surface'],
  ['textFaint', 'bg'],
  ['textFaint', 'surface'],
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
  'html:has(> .cteic-root),\n.cteic-root,\n.cteic-root *,\n.cteic-scrollbar',
  'html:has(> .cteic-root)::-webkit-scrollbar,\n.cteic-root::-webkit-scrollbar,\n.cteic-root *::-webkit-scrollbar,\n.cteic-scrollbar::-webkit-scrollbar',
  'html:has(> .cteic-root)::-webkit-scrollbar-track,\n.cteic-root::-webkit-scrollbar-track,\n.cteic-root *::-webkit-scrollbar-track,\n.cteic-scrollbar::-webkit-scrollbar-track',
  'html:has(> .cteic-root)::-webkit-scrollbar-thumb,\n.cteic-root::-webkit-scrollbar-thumb,\n.cteic-root *::-webkit-scrollbar-thumb,\n.cteic-scrollbar::-webkit-scrollbar-thumb',
  'html:has(> .cteic-root)::-webkit-scrollbar-thumb:hover,\n.cteic-root::-webkit-scrollbar-thumb:hover,\n.cteic-root *::-webkit-scrollbar-thumb:hover,\n.cteic-scrollbar::-webkit-scrollbar-thumb:hover',
  'html:has(> .cteic-root)::-webkit-scrollbar-corner,\n.cteic-root::-webkit-scrollbar-corner,\n.cteic-root *::-webkit-scrollbar-corner,\n.cteic-scrollbar::-webkit-scrollbar-corner',
];

it('styles standard and WebKit scrollbars on the page, under .cteic-root and on .cteic-scrollbar', () => {
  const standard = readBlock(
    'html:has(> .cteic-root),\n.cteic-root,\n.cteic-root *,\n.cteic-scrollbar'
  );
  expect(standard).toContain('scrollbar-width: thin;');
  expect(standard).toContain('scrollbar-color: var(--cteic-color-border-strong) transparent;');

  const webkit = readBlock(
    'html:has(> .cteic-root)::-webkit-scrollbar,\n.cteic-root::-webkit-scrollbar,\n.cteic-root *::-webkit-scrollbar,\n.cteic-scrollbar::-webkit-scrollbar'
  );
  expect(webkit).toContain('width: 8px;');
  expect(webkit).toContain('height: 8px;');

  const track = readBlock(
    'html:has(> .cteic-root)::-webkit-scrollbar-track,\n.cteic-root::-webkit-scrollbar-track,\n.cteic-root *::-webkit-scrollbar-track,\n.cteic-scrollbar::-webkit-scrollbar-track'
  );
  expect(track).toContain('background: transparent;');

  const thumb = readBlock(
    'html:has(> .cteic-root)::-webkit-scrollbar-thumb,\n.cteic-root::-webkit-scrollbar-thumb,\n.cteic-root *::-webkit-scrollbar-thumb,\n.cteic-scrollbar::-webkit-scrollbar-thumb'
  );
  expect(thumb).toContain('background-color: var(--cteic-color-border-strong);');
  expect(thumb).toContain('border-radius: var(--cteic-radius-full);');
  expect(thumb).toContain('border: 2px solid transparent;');
  expect(thumb).toContain('background-clip: content-box;');

  const thumbHover = readBlock(
    'html:has(> .cteic-root)::-webkit-scrollbar-thumb:hover,\n.cteic-root::-webkit-scrollbar-thumb:hover,\n.cteic-root *::-webkit-scrollbar-thumb:hover,\n.cteic-scrollbar::-webkit-scrollbar-thumb:hover'
  );
  expect(thumbHover).toContain('background-color: var(--cteic-color-text-muted);');

  const corner = readBlock(
    'html:has(> .cteic-root)::-webkit-scrollbar-corner,\n.cteic-root::-webkit-scrollbar-corner,\n.cteic-root *::-webkit-scrollbar-corner,\n.cteic-scrollbar::-webkit-scrollbar-corner'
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

it('gives the accent badge the accent background and its text colour', () => {
  const badge = readBlock('.cteic-badge--accent');

  expect(badge).toContain('background: var(--cteic-color-accent-bg);');
  expect(badge).toContain('color: var(--cteic-color-accent-text);');
});

it('draws the quiet button as a muted label with no fill', () => {
  const quiet = readBlock('.cteic-button--quiet');

  expect(quiet).toContain('background: transparent;');
  expect(quiet).toContain('color: var(--cteic-color-text-muted);');
  expect(readBlock('.cteic-button--quiet:hover:not(:disabled)')).toContain(
    'color: var(--cteic-color-text);'
  );
});

it('shows a disabled quiet button in the faint text colour at full opacity', () => {
  const disabled = readBlock('.cteic-button--quiet:disabled');

  expect(disabled).toContain('color: var(--cteic-color-text-faint);');
  expect(disabled).toContain('opacity: 1;');
  expect(css.indexOf('.cteic-button--quiet:disabled {')).toBeGreaterThan(
    css.indexOf('.cteic-button:disabled {')
  );
});

it('gives the button and the field input one control radius', () => {
  const radius = /border-radius: ([^;]+);/;

  expect(radius.exec(readBlock('.cteic-button'))?.[1]).toBe('var(--cteic-radius-sm)');
  expect(radius.exec(readBlock('.cteic-field__input'))?.[1]).toBe('var(--cteic-radius-sm)');
});

it('keeps the link underlined, so it does not rely on colour alone', () => {
  const link = readBlock('.cteic-link');

  expect(link).toContain('color: var(--cteic-color-link);');
  expect(link).toContain('text-decoration: underline;');
  expect(readBlock('.cteic-link:hover')).toContain('color: var(--cteic-color-text);');
  expect(readBlock('.cteic-link:hover')).not.toContain('text-decoration');
});

it('shows the same focus ring on the link and the tab bar item as on the other controls', () => {
  const rule = readBlock(
    '.cteic-button:focus-visible,\n.cteic-field__input:focus-visible,\n.cteic-link:focus-visible,\n.cteic-tab-bar__item:focus-visible'
  );

  expect(rule).toContain('outline: 2px solid var(--cteic-color-focus);');
});

it('fills the tab bar with the surface colour under a top border', () => {
  const bar = readBlock('.cteic-tab-bar');

  expect(bar).toContain('background: var(--cteic-color-surface);');
  expect(bar).toContain('border-top: 1px solid var(--cteic-color-border);');
});

it('shows the active tab bar item in the accent text colour and bold', () => {
  const active = readBlock(".cteic-tab-bar__item[aria-current='page']");

  expect(active).toContain('color: var(--cteic-color-accent-text);');
  expect(active).toContain('font-weight: 700;');
  expect(css.indexOf(".cteic-tab-bar__item[aria-current='page'] {")).toBeGreaterThan(
    css.indexOf('.cteic-tab-bar__item:hover {')
  );
});

it('sets the tab bar label at the smallest size on a 56px target', () => {
  const item = readBlock('.cteic-tab-bar__item');

  expect(item).toContain('font-size: var(--cteic-font-size-xs);');
  expect(item).toContain('min-height: 3.5rem;');
});

it('sets the stat label, figure and hint in the sizes and colours of the design', () => {
  expect(readBlock('.cteic-stat__label')).toContain('color: var(--cteic-color-text-muted);');
  expect(readBlock('.cteic-stat__label')).toContain('font-size: var(--cteic-font-size-sm);');
  expect(readBlock('.cteic-stat__value')).toContain('font-size: var(--cteic-font-size-3xl);');
  expect(readBlock('.cteic-stat__value')).toContain('font-weight: 700;');
  expect(readBlock('.cteic-stat__value')).toContain('line-height: 1.2;');
  expect(readBlock('.cteic-stat__hint')).toContain('color: var(--cteic-color-text-muted);');
  expect(readBlock('.cteic-stat__hint')).toContain('font-size: var(--cteic-font-size-sm);');
});

it('gives the stat tile no surface of its own', () => {
  expect(readBlock('.cteic-stat')).not.toMatch(/background|border/);
});
