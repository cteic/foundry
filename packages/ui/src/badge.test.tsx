// @vitest-environment jsdom
import './test-setup.js';

import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { Badge } from './badge.js';

it('shows its label as text, so the status does not rely on colour alone', () => {
  render(<Badge tone="danger">At risk</Badge>);

  expect(screen.getByText('At risk')).toBeVisible();
});

it('passes accessibility attributes through to the element', () => {
  render(
    <Badge tone="success" role="status">
      Synced
    </Badge>
  );

  expect(screen.getByRole('status')).toHaveTextContent('Synced');
});
