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
