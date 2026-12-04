import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

import { sharedCustomProperties, themeCustomProperties } from './lib/token-css.js';

const css = readFileSync(new URL('styles.css', import.meta.url), 'utf8');

function readBlock(selector: string): string {
  const start = css.indexOf(`${selector} {`);
  if (start === -1) throw new Error(`No block for ${selector} in styles.css`);
  return css.slice(start, css.indexOf('}', start));
}

function readCustomProperties(block: string): Map<string, string> {
  const properties = new Map<string, string>();
  for (const [, name, value] of block.matchAll(/(--cteic-[a-z-]+):\s*([^;]+);/g)) {
    if (name !== undefined && value !== undefined) properties.set(name, value.trim());
  }
  return properties;
}

const blocks = {
  light: readBlock(":root,\n[data-cteic-theme='light']"),
  systemDark: readBlock(":root:not([data-cteic-theme='light'])"),
  dark: readBlock("[data-cteic-theme='dark']"),
};

it('declares exactly the light colours and shared scales from tokens.ts on :root', () => {
  const expected = new Map([...themeCustomProperties('light'), ...sharedCustomProperties()]);

  expect(Object.fromEntries(readCustomProperties(blocks.light))).toEqual(
    Object.fromEntries(expected)
  );
});

it.each([
  ['the system dark preference', blocks.systemDark],
  ['data-cteic-theme="dark"', blocks.dark],
])('declares exactly the dark colours from tokens.ts for %s', (_name, block) => {
  expect(Object.fromEntries(readCustomProperties(block))).toEqual(
    Object.fromEntries(themeCustomProperties('dark'))
  );
});
