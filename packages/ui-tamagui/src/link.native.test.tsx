// @vitest-environment jsdom
import './test-setup.js';

import type * as TamaguiCore from '@tamagui/core';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import { Link } from './link.js';
import { PlatformProvider } from './platform.js';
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

const PRICING = 'https://example.com/pricing';

it('opens its destination through the provider when pressed', async () => {
  const user = userEvent.setup();
  const openLink = vi.fn();
  render(
    <TestProvider>
      <PlatformProvider openLink={openLink}>
        <Link href={PRICING}>See pricing</Link>
      </PlatformProvider>
    </TestProvider>
  );

  await user.click(screen.getByRole('link', { name: 'See pricing' }));

  expect(openLink).toHaveBeenCalledExactlyOnceWith(PRICING);
});

it('runs its own onPress and leaves the provider alone when it has one', async () => {
  const user = userEvent.setup();
  const openLink = vi.fn();
  const onPress = vi.fn();
  render(
    <TestProvider>
      <PlatformProvider openLink={openLink}>
        <Link href={PRICING} onPress={onPress}>
          See pricing
        </Link>
      </PlatformProvider>
    </TestProvider>
  );

  await user.click(screen.getByRole('link', { name: 'See pricing' }));

  expect(onPress).toHaveBeenCalledOnce();
  expect(openLink).not.toHaveBeenCalled();
});

it('stays on the page and throws nothing when the app gives no opener', async () => {
  const user = userEvent.setup();
  render(
    <TestProvider>
      <PlatformProvider>
        <Link href={PRICING}>See pricing</Link>
      </PlatformProvider>
    </TestProvider>
  );

  await user.click(screen.getByRole('link', { name: 'See pricing' }));

  expect(screen.getByRole('link', { name: 'See pricing' })).toBeVisible();
});
