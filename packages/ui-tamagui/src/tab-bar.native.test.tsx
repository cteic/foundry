// @vitest-environment jsdom
import './test-setup.js';

import type * as TamaguiCore from '@tamagui/core';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import { PlatformProvider, type OpenLink } from './platform.js';
import { TabBar, TabBarItem } from './tab-bar.js';
import { TestProvider } from './test-provider.js';

// Runs the native branch through the DOM. Tamagui itself still renders for the web.
vi.mock('@tamagui/core', async (importOriginal) => ({
  ...(await importOriginal<typeof TamaguiCore>()),
  isWeb: false,
}));

interface BarOptions {
  onPress?: () => void;
  openLink?: OpenLink;
}

function renderBar({ onPress, openLink }: BarOptions = {}) {
  const user = userEvent.setup();
  render(
    <TestProvider>
      <PlatformProvider openLink={openLink}>
        <TabBar aria-label="Main">
          <TabBarItem href="/" label="Home" isActive />
          <TabBarItem href="/activity" label="Activity" {...(onPress ? { onPress } : {})} />
          <TabBarItem label="More" />
        </TabBar>
      </PlatformProvider>
    </TestProvider>
  );
  return { user };
}

it('keeps the link and button roles, and leaves the web attributes off', () => {
  renderBar();

  expect(screen.getByRole('link', { name: 'Activity' })).not.toHaveAttribute('href');
  expect(screen.getByRole('button', { name: 'More' })).not.toHaveAttribute('type');
});

it('marks the active item selected, since React Native has no current page state', () => {
  renderBar();

  expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-selected', 'true');
  expect(screen.getByRole('link', { name: 'Home' })).not.toHaveAttribute('aria-current');
  expect(screen.getByRole('link', { name: 'Activity' })).toHaveAttribute('aria-selected', 'false');
});

it('opens the destination of a pressed link item through the provider', async () => {
  const openLink = vi.fn();
  const { user } = renderBar({ openLink });

  await user.click(screen.getByRole('link', { name: 'Activity' }));

  expect(openLink).toHaveBeenCalledExactlyOnceWith('/activity');
});

it('runs the own onPress of a link item and leaves the provider alone', async () => {
  const onPress = vi.fn();
  const openLink = vi.fn();
  const { user } = renderBar({ onPress, openLink });

  await user.click(screen.getByRole('link', { name: 'Activity' }));

  expect(onPress).toHaveBeenCalledOnce();
  expect(openLink).not.toHaveBeenCalled();
});

it('never opens anything for a button item, which has no destination', async () => {
  const openLink = vi.fn();
  const { user } = renderBar({ openLink });

  await user.click(screen.getByRole('button', { name: 'More' }));

  expect(openLink).not.toHaveBeenCalled();
});

it('stays on the page and throws nothing when the app gives no opener', async () => {
  const { user } = renderBar();

  await user.click(screen.getByRole('link', { name: 'Activity' }));

  expect(screen.getByRole('link', { name: 'Activity' })).toBeVisible();
});
