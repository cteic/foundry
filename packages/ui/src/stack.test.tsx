// @vitest-environment jsdom
import './test-setup.js';

import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { Stack } from './stack.js';

it('renders its children in order', () => {
  render(
    <Stack direction="horizontal" gap="sm" role="group" aria-label="Actions">
      <button type="button">Save</button>
      <button type="button">Cancel</button>
    </Stack>
  );

  const names = screen.getAllByRole('button').map((button) => button.textContent);

  expect(screen.getByRole('group', { name: 'Actions' })).toBeVisible();
  expect(names).toEqual(['Save', 'Cancel']);
});
