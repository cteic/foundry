// @vitest-environment jsdom
import './test-setup.js';

import type * as TamaguiCore from '@tamagui/core';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useReducer, useState } from 'react';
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

/** An app that shows what its opener received and how often. The item's own handler selects Activity. */
function Bar({ hasOpener = true, hasOwnPress = false }: BarProps) {
  const [opened, setOpened] = useState('');
  const [opens, countOpen] = useReducer((count: number) => count + 1, 0);
  const openLink = (href: string) => {
    setOpened(href);
    countOpen();
  };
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
      <PlatformProvider openLink={hasOpener ? openLink : undefined}>
        <TabBar aria-label="Main">
          <TabBarItem href="/" label="Home" isActive={!isOnActivity} />
          <TabBarItem href="/activity" label="Activity" isActive={isOnActivity} {...pressProps} />
          <TabBarItem label="More" />
        </TabBar>
      </PlatformProvider>
      <output aria-label="Opened destination">{opened}</output>
      <output aria-label="Times opened">{String(opens)}</output>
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

it('stops opening through the provider once a link item has its own onPress', async () => {
  const { rerender } = render(<Bar />);
  await press('link', 'Activity');
  expect(screen.getByLabelText('Times opened')).toHaveTextContent('1');

  rerender(<Bar hasOwnPress />);
  await press('link', 'Activity');

  expect(screen.getByRole('link', { name: 'Activity' })).toHaveAttribute('aria-selected', 'true');
  expect(screen.getByLabelText('Times opened')).toHaveTextContent('1');
});

it('never opens anything for a button item, which has no destination', async () => {
  render(<Bar />);
  await press('link', 'Activity');

  await press('button', 'More');

  expect(screen.getByLabelText('Opened destination')).toHaveTextContent('/activity');
  expect(screen.getByLabelText('Times opened')).toHaveTextContent('1');
});

it('stops opening, and throws nothing, once the app gives no opener', async () => {
  const { rerender } = render(<Bar />);
  await press('link', 'Activity');
  expect(screen.getByLabelText('Times opened')).toHaveTextContent('1');

  rerender(<Bar hasOpener={false} />);

  await expect(press('link', 'Activity')).resolves.toBeUndefined();
  expect(screen.getByLabelText('Times opened')).toHaveTextContent('1');
});
