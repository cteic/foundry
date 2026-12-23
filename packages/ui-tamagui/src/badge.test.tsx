// @vitest-environment jsdom
import './test-setup.js';

import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { defaultLightTheme } from '@cteic/tokens';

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

function toRgb(hex: string): string {
  const channels = [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16));
  return `rgb(${channels.join(', ')})`;
}

it('shows the accent tone in the accent background and its text colour', () => {
  render(
    <TestProvider>
      <Badge tone="accent">Beta</Badge>
    </TestProvider>
  );

  const style = getComputedStyle(screen.getByText('Beta'));
  expect(style.backgroundColor).toBe(toRgb(defaultLightTheme.colors.accentBg));
  expect(style.color).toBe(toRgb(defaultLightTheme.colors.accentText));
});
