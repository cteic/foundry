import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

/** WCAG 2.2 AA plus axe's best-practice rules: the cteic accessibility bar. */
export const wcagTags = [
  'wcag2a',
  'wcag2aa',
  'wcag21a',
  'wcag21aa',
  'wcag22aa',
  'best-practice',
] as const;

export interface A11yOptions {
  /** axe tags to run. Default: `wcagTags`. */
  tags?: readonly string[];
  /** axe rule ids to skip, each with a reason in the calling test. */
  disableRules?: readonly string[];
  /** CSS selector to limit the scan to. Default: the whole page. */
  include?: string;
}

export interface ViolationLike {
  id: string;
  help: string;
  nodes: readonly { target: readonly unknown[] }[];
}

/** One line per violated rule, naming the first failing element so the report points somewhere. */
export function summarizeViolations(violations: readonly ViolationLike[]): string[] {
  return violations.map((violation) => {
    const count = violation.nodes.length;
    const first = violation.nodes[0]?.target.map(String).join(' ') ?? 'unknown element';
    return `${violation.id}: ${String(count)} element(s). ${violation.help}. First: ${first}`;
  });
}

/** Run axe on the page and return one summary line per violated rule. */
export async function findA11yViolations(page: Page, options: A11yOptions = {}): Promise<string[]> {
  let builder = new AxeBuilder({ page }).withTags([...(options.tags ?? wcagTags)]);
  if (options.disableRules !== undefined && options.disableRules.length > 0) {
    builder = builder.disableRules([...options.disableRules]);
  }
  if (options.include !== undefined) {
    builder = builder.include(options.include);
  }
  const results = await builder.analyze();
  return summarizeViolations(results.violations);
}

/** Fail the test when axe finds any violation. The failure lists each rule and its first element. */
export async function expectNoA11yViolations(page: Page, options: A11yOptions = {}): Promise<void> {
  expect(await findA11yViolations(page, options)).toEqual([]);
}
