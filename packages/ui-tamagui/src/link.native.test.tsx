// @vitest-environment jsdom
import './test-setup.js';

import type * as TamaguiCore from '@tamagui/core';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';

import { Link } from './link.js';
import { PlatformProvider } from './platform.js';
import { TestProvider } from './test-provider.js';

// Runs the native branch through the DOM. Tamagui itself still renders for the web.
vi.mock('@tamagui/core', async (importOriginal) => ({
  ...(await importOriginal<typeof TamaguiCore>()),
  isWeb: false,
}));

const PRICING = 'https://example.com/pricing';

interface AppProps {
  /** The app passes an opener to the provider. */
  hasOpener?: boolean;
  /** The link has its own `onPress`. */
  hasOwnPress?: boolean;
}

/** An app that shows what its opener received, and whether the link's own handler ran. */
function App({ hasOpener = true, hasOwnPress = false }: AppProps) {
  const [opened, setOpened] = useState('');
  const [ownPress, setOwnPress] = useState('');
  const pressProps = hasOwnPress
    ? {
        onPress: () => {
          setOwnPress('ran');
        },
      }
    : {};
  return (
    <TestProvider>
      <PlatformProvider openLink={hasOpener ? setOpened : undefined}>
        <Link href={PRICING} target="_blank" rel="noreferrer" {...pressProps}>
          See pricing
        </Link>
      </PlatformProvider>
      <output aria-label="Opened destination">{opened}</output>
      <output aria-label="Own handler">{ownPress}</output>
    </TestProvider>
  );
}

async function pressLink() {
  const user = userEvent.setup();
  await user.click(screen.getByRole('link', { name: 'See pricing' }));
}

it('keeps the link role and its name, and leaves the anchor attributes off', () => {
  render(<App />);

  const link = screen.getByRole('link', { name: 'See pricing' });
  expect(link).not.toHaveAttribute('href');
  expect(link).not.toHaveAttribute('target');
  expect(link).not.toHaveAttribute('rel');
});

it('opens its destination through the provider when pressed', async () => {
  render(<App />);

  await pressLink();

  expect(screen.getByLabelText('Opened destination')).toHaveTextContent(PRICING);
});

it('runs its own onPress and leaves the provider alone when it has one', async () => {
  render(<App hasOwnPress />);

  await pressLink();

  expect(screen.getByLabelText('Own handler')).toHaveTextContent('ran');
  expect(screen.getByLabelText('Opened destination')).toBeEmptyDOMElement();
});

it('stays on the page and throws nothing when the app gives no opener', async () => {
  render(<App hasOpener={false} />);

  await pressLink();

  expect(screen.getByRole('link', { name: 'See pricing' })).toBeVisible();
  expect(screen.getByLabelText('Opened destination')).toBeEmptyDOMElement();
});
