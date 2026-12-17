import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

import { createTheme } from '@cteic/tokens';

import { themeCss } from './lib/theme-css.js';
import { sharedCustomProperties, themeCustomProperties } from './lib/token-css.js';

const css = readFileSync(new URL('styles.css', import.meta.url), 'utf8');

function readBlock(source: string, selector: string): string {
  const start = source.indexOf(`${selector} {`);
  if (start === -1) throw new Error(`No block for ${selector}`);
  return source.slice(start, source.indexOf('}', start));
}

function readCustomProperties(block: string): Map<string, string> {
  const properties = new Map<string, string>();
  for (const [, name, value] of block.matchAll(/(--cteic-[a-z-]+):\s*([^;]+);/g)) {
    if (name !== undefined && value !== undefined) properties.set(name, value.trim());
  }
  return properties;
}

it('declares exactly the shared scales from tokens.ts on :root, and no colour', () => {
  expect(Object.fromEntries(readCustomProperties(readBlock(css, ':root')))).toEqual(
    Object.fromEntries(sharedCustomProperties())
  );
});

it.each([
  ['the default light theme', ':root', 'light'],
  ['data-cteic-theme="light"', "[data-cteic-theme='light']", 'light'],
  ['the system dark preference', ':root:not([data-cteic-theme])', 'dark'],
  ['data-cteic-theme="dark"', "[data-cteic-theme='dark']", 'dark'],
] as const)('ships the @cteic/tokens colours for %s', (_name, selector, theme) => {
  const declared = readCustomProperties(readBlock(themeCss(), selector));

  for (const [name, value] of themeCustomProperties(theme)) {
    expect(declared.get(name)).toBe(value);
  }
});

it('finds every colour the components use in a theme built with createTheme', () => {
  const product = createTheme({
    name: 'product-light',
    label: 'Product light',
    mode: 'light',
    neutral: 'sage',
    accent: 'jade',
  });
  const declared = readCustomProperties(readBlock(themeCss(product), ':root'));
  const used = [...css.matchAll(/var\((--cteic-color-[a-z-]+)\)/g)].map(([, name]) => name ?? '');

  expect(used.length).toBeGreaterThan(0);
  expect(used.filter((name) => !declared.has(name))).toEqual([]);
  expect(declared.get('--cteic-color-primary')).toBe(product.colors.primary);
});

const COLOUR_LITERAL = /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(/;

function listFiles(directory: URL): URL[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const url = new URL(entry.isDirectory() ? `${entry.name}/` : entry.name, directory);
    return entry.isDirectory() ? listFiles(url) : [url];
  });
}

it('keeps no colour literal in the package source outside tests', () => {
  const offenders = [
    ...listFiles(new URL('./', import.meta.url)),
    ...listFiles(new URL('../scripts/', import.meta.url)),
  ]
    .filter((url) => !/\.test\.tsx?$|test-setup\.ts$/.test(url.pathname))
    .filter((url) => COLOUR_LITERAL.test(readFileSync(url, 'utf8')))
    .map((url) => url.pathname);

  expect(offenders).toEqual([]);
});
