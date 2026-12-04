// @vitest-environment jsdom
import './test-setup.js';

import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { Stack } from './stack.js';

it('renders its children in order', () => {
  render(
    <Stack direction="horizontal" gap="sm" role="toolbar" aria-label="Actions">
      <button type="button">Save</button>
      <button type="button">Cancel</button>
    </Stack>
  );

  const names = screen.getAllByRole('button').map((button) => button.textContent);

  expect(screen.getByRole('toolbar', { name: 'Actions' })).toBeVisible();
  expect(names).toEqual(['Save', 'Cancel']);
});

it('renders as a list with list items when given as="ul"', () => {
  render(
    <Stack as="ul" aria-label="Outputs">
      <li>First</li>
      <li>Second</li>
    </Stack>
  );

  const list = screen.getByRole('list', { name: 'Outputs' });

  expect(list.tagName).toBe('UL');
  expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
    'First',
    'Second',
  ]);
});

it('renders as a navigation landmark when given as="nav"', () => {
  render(
    <Stack as="nav" direction="horizontal" aria-label="Sections">
      <a href="#inputs">Inputs</a>
    </Stack>
  );

  expect(screen.getByRole('navigation', { name: 'Sections' })).toContainElement(
    screen.getByRole('link', { name: 'Inputs' })
  );
});

it('keeps the explicit Safari list role when the caller passes undefined', () => {
  render(
    <Stack as="ul" role={undefined} aria-label="Outputs">
      <li>First</li>
    </Stack>
  );

  expect(screen.getByRole('list', { name: 'Outputs' })).toHaveAttribute('role', 'list');
});

it('preserves an explicit role override', () => {
  render(<Stack as="ul" role="toolbar" aria-label="Outputs" />);

  expect(screen.getByRole('toolbar', { name: 'Outputs' })).toBeVisible();
});
