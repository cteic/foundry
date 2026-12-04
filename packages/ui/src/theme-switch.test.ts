import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const css = readFileSync(new URL('styles.css', import.meta.url), 'utf8');

// A colour transition animates the background when the theme changes, while the text colour swaps
// at once. For the length of the transition, light text sits on a light background at about 1:1
// contrast. A hover-only transition has the same fault while the pointer rests on the element.
const COLOUR_PROPERTY = /\b(all|background|background-color|border|border-color|color|outline)\b/;

interface CssRule {
  selector: string;
  body: string;
}

function readRules(source: string): CssRule[] {
  const withoutComments = source.replaceAll(/\/\*[\s\S]*?\*\//g, '');
  return [...withoutComments.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => ({
    selector: (selector ?? '').trim(),
    body: body ?? '',
  }));
}

function readTransitions(body: string): string[] {
  return [...body.matchAll(/transition(?:-property)?\s*:\s*([^;]+);/g)].map(
    ([, value]) => value ?? ''
  );
}

function isColourTransition(value: string): boolean {
  if (COLOUR_PROPERTY.test(value)) return true;

  // A transition with no property name, such as `transition: 150ms`, applies to every property.
  let depth = 0;
  let start = 0;
  const startsWithTime = /^\s*[\d.]+m?s\b/;
  for (const { 0: token, index } of value.matchAll(/[(),]/g)) {
    if (token === '(') depth++;
    else if (token === ')') depth--;
    else if (depth === 0) {
      if (startsWithTime.test(value.slice(start, index))) return true;
      start = index + 1;
    }
  }
  return startsWithTime.test(value.slice(start));
}

it('runs no colour transition on any element, so a theme change never drops contrast', () => {
  const offenders = readRules(css)
    .filter((rule) => readTransitions(rule.body).some(isColourTransition))
    .map((rule) => rule.selector);

  expect(offenders).toEqual([]);
});

it.each<[string, boolean]>([
  ['background-color 150ms ease-out, border-color 150ms ease-out', true],
  ['transform 150ms ease-out, 150ms', true],
  ['opacity var(--duration, 150ms), transform 150ms ease-out', false],
])('checks transition shorthand %s for colour animation', (value, expected) => {
  const [rule] = readRules(`.cteic-button { transition: ${value}; }`);

  expect(readTransitions(rule?.body ?? '').some(isColourTransition)).toBe(expected);
});
