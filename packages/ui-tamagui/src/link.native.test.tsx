// @vitest-environment jsdom
import './test-setup.js';

import type * as TamaguiCore from '@tamagui/core';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import { Link } from './link.js';
import { TestProvider } from './test-provider.js';

// Runs the native branch through the DOM. Tamagui itself still renders for the web.
vi.mock('@tamagui/core', async (importOriginal) => ({
  ...(await importOriginal<typeof TamaguiCore>()),
  isWeb: false,
}));

it('keeps the link role and its name, and leaves the anchor attributes off', () => {
  render(
    <TestProvider>
      <Link href="https://example.com/pricing" target="_blank" rel="noreferrer">
        See pricing
      </Link>
    </TestProvider>
  );

  const link = screen.getByRole('link', { name: 'See pricing' });
  expect(link).not.toHaveAttribute('href');
  expect(link).not.toHaveAttribute('target');
  expect(link).not.toHaveAttribute('rel');
});

it('opens its destination through onPress, since React Native follows no href', async () => {
  const user = userEvent.setup();
  const open = vi.fn();
  render(
    <TestProvider>
      <Link
        href="https://example.com/pricing"
        onPress={() => {
          open('https://example.com/pricing');
        }}
      >
        See pricing
      </Link>
    </TestProvider>
  );

  await user.click(screen.getByRole('link', { name: 'See pricing' }));

  expect(open).toHaveBeenCalledExactlyOnceWith('https://example.com/pricing');
});
