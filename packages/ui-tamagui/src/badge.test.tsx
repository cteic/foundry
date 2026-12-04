// @vitest-environment jsdom
import './test-setup.js';

import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { Badge } from './badge.js';
import { TestProvider } from './test-provider.js';

it('shows its label as text, so the status does not rely on colour alone', () => {
  render(
    <TestProvider>
      <Badge tone="success">Confirmed</Badge>
    </TestProvider>
  );

  expect(screen.getByText('Confirmed')).toBeVisible();
});

it('passes accessibility attributes through to the element', () => {
  render(
    <TestProvider>
      <Badge tone="danger" aria-label="Status: failed">
        Failed
      </Badge>
    </TestProvider>
  );

  expect(screen.getByLabelText('Status: failed')).toHaveTextContent('Failed');
});
