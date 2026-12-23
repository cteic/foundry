// @vitest-environment jsdom
import './test-setup.js';

import type * as TamaguiCore from '@tamagui/core';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';

import { PlatformProvider } from './platform.js';
import { TabBar, TabBarItem } from './tab-bar.js';
import { TestProvider } from './test-provider.js';

// Runs the native branch through the DOM. Tamagui itself still renders for the web.
vi.mock('@tamagui/core', async (importOriginal) => ({
  ...(await importOriginal<typeof TamaguiCore>()),
  isWeb: false,
}));

interface BarProps {
  /** The app passes an opener to the provider. */
  hasOpener?: boolean;
  /** The Activity item has its own `onPress`. */
  hasOwnPress?: boolean;
}

/** An app that shows what its opener received, and selects Activity from the item's own handler. */
function Bar({ hasOpener = true, hasOwnPress = false }: BarProps) {
  const [opened, setOpened] = useState('');
  const [isOnActivity, setIsOnActivity] = useState(false);
  const pressProps = hasOwnPress
    ? {
        onPress: () => {
          setIsOnActivity(true);
        },
      }
    : {};
  return (
    <TestProvider>
      <PlatformProvider openLink={hasOpener ? setOpened : undefined}>
        <TabBar aria-label="Main">
          <TabBarItem href="/" label="Home" isActive={!isOnActivity} />
          <TabBarItem href="/activity" label="Activity" isActive={isOnActivity} {...pressProps} />
          <TabBarItem label="More" />
        </TabBar>
      </PlatformProvider>
      <output aria-label="Opened destination">{opened}</output>
    </TestProvider>
  );
}

async function press(role: 'link' | 'button', name: string) {
  const user = userEvent.setup();
  await user.click(screen.getByRole(role, { name }));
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
  expect(screen.getByRole('link', { name: 'Activity' })).toHaveAttribute('aria-selected', 'false');
});

it('opens the destination of a pressed link item through the provider', async () => {
  render(<Bar />);

  await press('link', 'Activity');

  expect(screen.getByLabelText('Opened destination')).toHaveTextContent('/activity');
});

it('runs the own onPress of a link item and leaves the provider alone', async () => {
  render(<Bar hasOwnPress />);

  await press('link', 'Activity');

  expect(screen.getByRole('link', { name: 'Activity' })).toHaveAttribute('aria-selected', 'true');
  expect(screen.getByLabelText('Opened destination')).toBeEmptyDOMElement();
});

it('never opens anything for a button item, which has no destination', async () => {
  render(<Bar />);

  await press('button', 'More');

  expect(screen.getByLabelText('Opened destination')).toBeEmptyDOMElement();
});

it('stays on the page and throws nothing when the app gives no opener', async () => {
  render(<Bar hasOpener={false} />);

  await press('link', 'Activity');

  expect(screen.getByRole('link', { name: 'Activity' })).toBeVisible();
  expect(screen.getByLabelText('Opened destination')).toBeEmptyDOMElement();
});
