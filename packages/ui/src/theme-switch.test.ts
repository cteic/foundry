import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const css = readFileSync(new URL('styles.css', import.meta.url), 'utf8');

// A colour transition on a resting element animates the background when the theme changes, while
// the text colour swaps at once. For the length of the transition, light text sits on a light
// background at about 1:1 contrast. A transition is safe only under an interaction state.
const COLOUR_PROPERTY = /\b(all|background|background-color|border|border-color|color|outline)\b/;
const INTERACTION_STATE = /:(hover|focus-visible|focus|active)\b/;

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
  const trimmed = value.trim();
  if (trimmed === 'none') return false;
  // A transition with no property name, such as `transition: 150ms`, applies to every property.
  return COLOUR_PROPERTY.test(trimmed) || /^[\d.]+m?s\b/.test(trimmed);
}

it('runs no colour transition on an element at rest, so a theme change never drops contrast', () => {
  const offenders = readRules(css)
    .filter((rule) => readTransitions(rule.body).some(isColourTransition))
    .map((rule) => rule.selector)
    .filter((selector) => selector.split(',').some((part) => !INTERACTION_STATE.test(part)));

  expect(offenders).toEqual([]);
});

it('catches the resting-state colour transition this test guards against', () => {
  const broken = `.cteic-button { transition: background-color 150ms ease-out, border-color 150ms ease-out; }`;

  const rules = readRules(broken).filter((rule) =>
    readTransitions(rule.body).some(isColourTransition)
  );

  expect(rules.map((rule) => rule.selector)).toEqual(['.cteic-button']);
});
