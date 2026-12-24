// @vitest-environment jsdom
import './test-setup.js';

import type * as TamaguiCore from '@tamagui/core';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';

import { TabBar, TabBarItem } from './tab-bar.js';
import { TestProvider } from './test-provider.js';

// Runs the native branch through the DOM. Tamagui itself still renders for the web.
vi.mock('@tamagui/core', async (importOriginal) => ({
  ...(await importOriginal<typeof TamaguiCore>()),
  isWeb: false,
}));

function Bar() {
  const [isOnActivity, setIsOnActivity] = useState(false);
  const open = () => {
    setIsOnActivity(true);
  };
  return (
    <TestProvider>
      <TabBar aria-label="Main">
        <TabBarItem href="/" label="Home" isActive={!isOnActivity} />
        <TabBarItem href="/a" label="Activity" isActive={isOnActivity} onPress={open} />
        <TabBarItem label="More" />
      </TabBar>
    </TestProvider>
  );
}

it('keeps the link and button roles, and leaves the web attributes off', () => {
  render(<Bar />);

  expect(screen.getByRole('link', { name: 'Activity' })).not.toHaveAttribute('href');
  expect(screen.getByRole('button', { name: 'More' })).not.toHaveAttribute('type');
});

it('marks the active item selected, since React Native has no current page state', () => {
  render(<Bar />);

  expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-selected', 'true');
  expect(screen.getByRole('link', { name: 'Home' })).not.toHaveAttribute('aria-current');
});

it('runs onPress for an item with an href, since React Native follows no href', async () => {
  const user = userEvent.setup();
  render(<Bar />);

  const activity = screen.getByRole('link', { name: 'Activity' });
  expect(activity).toHaveAttribute('aria-selected', 'false');
  await user.click(activity);
  expect(activity).toHaveAttribute('aria-selected', 'true');
});
