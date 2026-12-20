// @vitest-environment jsdom
import './test-setup.js';

import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { StatTile } from './stat-tile.js';

it('pairs the label with its figure as a term and its description', () => {
  render(<StatTile label="Balance" value="42.00" />);

  expect(screen.getByRole('term')).toHaveTextContent('Balance');
  expect(screen.getByRole('definition')).toHaveTextContent('42.00');
});

it('adds the hint as a second description of the same term', () => {
  render(<StatTile label="Balance" value="42.00" hint="Updated 2 minutes ago" />);

  const [figure, hint] = screen.getAllByRole('definition');
  expect(figure).toHaveTextContent('42.00');
  expect(hint).toHaveTextContent('Updated 2 minutes ago');
  expect(screen.getAllByRole('term')).toHaveLength(1);
});

it('renders no hint element when it has no hint', () => {
  render(<StatTile label="Balance" value="42.00" hint={undefined} />);

  expect(screen.getAllByRole('definition')).toHaveLength(1);
});

it('takes a rendered figure, and passes attributes to the list', () => {
  render(<StatTile label="Uptime" value={<strong>99.9%</strong>} aria-label="Service uptime" />);

  expect(screen.getByText('99.9%')).toBeVisible();
  expect(screen.getByLabelText('Service uptime')).toHaveClass('cteic-stat');
});
