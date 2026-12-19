import { createBdd } from 'playwright-bdd';

const { Given } = createBdd();

Given('the number {int}', ({}, value: number) => {
  if (value < 0) throw new Error('The fixture only uses positive numbers');
});
