// @vitest-environment jsdom
import './test-setup.js';

import type * as TamaguiCore from '@tamagui/core';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import { TabBar, TabBarItem } from './tab-bar.js';
import { TestProvider } from './test-provider.js';

// Runs the native branch through the DOM. Tamagui itself still renders for the web.
vi.mock('@tamagui/core', async (importOriginal) => ({
  ...(await importOriginal<typeof TamaguiCore>()),
  isWeb: false,
}));

function renderBar(onPress: () => void = vi.fn()) {
  const user = userEvent.setup();
  render(
    <TestProvider>
      <TabBar aria-label="Main">
        <TabBarItem href="/" label="Home" isActive />
        <TabBarItem href="/activity" label="Activity" onPress={onPress} />
        <TabBarItem label="More" />
      </TabBar>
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

it('runs onPress for an item with an href, since React Native follows no href', async () => {
  const onPress = vi.fn();
  const { user } = renderBar(onPress);

  await user.click(screen.getByRole('link', { name: 'Activity' }));

  expect(onPress).toHaveBeenCalledOnce();
});
