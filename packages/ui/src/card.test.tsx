// @vitest-environment jsdom
import './test-setup.js';

import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { Card } from './card.js';

it('names its region after its title', () => {
  render(
    <Card title="Balance">
      <p>42.00</p>
    </Card>
  );

  expect(screen.getByRole('region', { name: 'Balance' })).toHaveTextContent('42.00');
});

it('renders the title as a heading at the level the page needs', () => {
  render(<Card title="Recent activity" headingLevel={3} />);

  expect(screen.getByRole('heading', { level: 3, name: 'Recent activity' })).toBeVisible();
});

it('renders no heading when it has no title', () => {
  render(
    <Card>
      <p>Body only</p>
    </Card>
  );

  expect(screen.getByText('Body only')).toBeVisible();
  expect(screen.queryByRole('heading')).not.toBeInTheDocument();
});
