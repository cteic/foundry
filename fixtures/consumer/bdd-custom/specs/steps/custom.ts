import { dirname, relative } from 'node:path';
import { expect } from '@playwright/test';
import { createBdd } from 'playwright-bdd';

const { Given, When, Then } = createBdd();

let total = 0;

Given('the number {int}', ({}, value: number) => {
  total = value;
});

When('I add {int}', ({}, value: number) => {
  total += value;
});

Then('the total is {int}', ({}, expected: number) => {
  expect(total).toBe(expected);
});

// Reads the path Playwright itself resolves, so it needs no browser.
Then('its {string} screenshot is kept in {string}', ({ $testInfo }, name: string, dir: string) => {
  const path = $testInfo.snapshotPath(name, { kind: 'screenshot' });
  expect(dirname(relative(process.cwd(), path))).toBe(dir);
});

Then('the test was generated in {string}', ({ $testInfo }, dir: string) => {
  expect(dirname(relative(process.cwd(), $testInfo.file))).toBe(dir);
});
