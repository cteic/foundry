// @vitest-environment jsdom
import './test-setup.js';

import { Text } from '@tamagui/core';
import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { Card, type CardProps } from './card.js';
import { TestProvider } from './test-provider.js';

function renderCard(props: Partial<CardProps> = {}) {
  render(
    <TestProvider>
      <Card {...props}>
        <Text>Balance: 12</Text>
      </Card>
    </TestProvider>
  );
}

it('names its region after its title, through the heading', () => {
  renderCard({ title: 'Account' });

  const region = screen.getByRole('region', { name: 'Account' });
  expect(region).toHaveTextContent('Balance: 12');
  expect(region).toHaveAttribute('aria-labelledby', screen.getByRole('heading').id);
});

it('renders the title as a heading at the level the page needs', () => {
  renderCard({ title: 'Account', headingLevel: 3 });

  expect(screen.getByRole('heading', { name: 'Account', level: 3 }).tagName).toBe('H3');
});

it('renders no heading and no region when it has no title', () => {
  renderCard();

  expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  expect(screen.queryByRole('region')).not.toBeInTheDocument();
  expect(screen.getByText('Balance: 12')).toBeVisible();
});
