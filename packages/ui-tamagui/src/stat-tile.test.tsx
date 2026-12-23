// @vitest-environment jsdom
import './test-setup.js';

import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { defaultLightTheme, fontSize } from '@cteic/tokens';

import { StatTile } from './stat-tile.js';
import { TestProvider } from './test-provider.js';

function toRgb(hex: string): string {
  const channels = [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16));
  return `rgb(${channels.join(', ')})`;
}

it('pairs the label with its figure as a term and its description', () => {
  render(
    <TestProvider>
      <StatTile label="Balance" value="42.00" />
    </TestProvider>
  );

  expect(screen.getByRole('term')).toHaveTextContent('Balance');
  expect(screen.getByRole('definition')).toHaveTextContent('42.00');
});

it('adds the hint as a second description of the same term', () => {
  render(
    <TestProvider>
      <StatTile label="Balance" value="42.00" hint="Updated 2 minutes ago" />
    </TestProvider>
  );

  const [figure, hint] = screen.getAllByRole('definition');
  expect(figure).toHaveTextContent('42.00');
  expect(hint).toHaveTextContent('Updated 2 minutes ago');
  expect(screen.getAllByRole('term')).toHaveLength(1);
});

it('renders no hint element when it has no hint', () => {
  render(
    <TestProvider>
      <StatTile label="Balance" value="42.00" hint={undefined} />
    </TestProvider>
  );

  expect(screen.getAllByRole('definition')).toHaveLength(1);
});

it('passes accessibility attributes to the list', () => {
  render(
    <TestProvider>
      <StatTile label="Uptime" value="99.9%" aria-label="Service uptime" />
    </TestProvider>
  );

  expect(screen.getByLabelText('Service uptime').tagName).toBe('DL');
});

it('shows the figure large and bold, and the label and hint in the muted text colour', () => {
  render(
    <TestProvider>
      <StatTile label="Balance" value="42.00" hint="Updated 2 minutes ago" />
    </TestProvider>
  );

  const figure = getComputedStyle(screen.getByText('42.00'));
  expect(figure.fontSize).toBe(`${String(fontSize['3xl'])}px`);
  expect(figure.fontWeight).toBe('700');
  const muted = toRgb(defaultLightTheme.colors.textMuted);
  expect(getComputedStyle(screen.getByText('Balance')).color).toBe(muted);
  expect(getComputedStyle(screen.getByText('Updated 2 minutes ago')).color).toBe(muted);
});
