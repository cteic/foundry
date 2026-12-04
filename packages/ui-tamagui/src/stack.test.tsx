// @vitest-environment jsdom
import './test-setup.js';

import { Text } from '@tamagui/core';
import { render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';

import { Stack, StackItem } from './stack.js';
import { TestProvider } from './test-provider.js';

it('renders its children in order', () => {
  render(
    <TestProvider>
      <Stack data-testid="stack">
        <Text>First</Text>
        <Text>Second</Text>
      </Stack>
    </TestProvider>
  );

  expect(screen.getByTestId('stack')).toHaveTextContent('FirstSecond');
});

it('renders as a list with list items when given as="ul"', () => {
  render(
    <TestProvider>
      <Stack as="ul" aria-label="Steps">
        <StackItem>
          <Text>Sign</Text>
        </StackItem>
        <StackItem>
          <Text>Send</Text>
        </StackItem>
      </Stack>
    </TestProvider>
  );

  const list = screen.getByRole('list', { name: 'Steps' });
  expect(list.tagName).toBe('UL');
  expect(within(list).getAllByRole('listitem')).toHaveLength(2);
});

it('renders as a navigation landmark when given as="nav"', () => {
  render(
    <TestProvider>
      <Stack as="nav" aria-label="Main">
        <Text>Home</Text>
      </Stack>
    </TestProvider>
  );

  expect(screen.getByRole('navigation', { name: 'Main' }).tagName).toBe('NAV');
});

it('leaves a header inside a section to the web, so it is not a page banner', () => {
  render(
    <TestProvider>
      <section aria-label="Account">
        <Stack as="header">
          <Text>Balance</Text>
        </Stack>
      </section>
    </TestProvider>
  );

  expect(screen.getByText('Balance').closest('header')).not.toHaveAttribute('role');
});
