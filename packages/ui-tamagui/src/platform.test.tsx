// @vitest-environment jsdom
import './test-setup.js';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it } from 'vitest';

import { PlatformProvider, useOpenLink } from './platform.js';
import { TestProvider } from './test-provider.js';

const DOCS = 'https://example.com/docs';

function OpenDocs() {
  const openLink = useOpenLink();
  return (
    <button
      type="button"
      disabled={openLink === undefined}
      onClick={() => {
        openLink?.(DOCS);
      }}
    >
      Open docs
    </button>
  );
}

/** An app whose opener shows the destination it was given, as a browser would show the page. */
function AppWithOpener() {
  const [opened, setOpened] = useState('');
  return (
    <TestProvider>
      <PlatformProvider openLink={setOpened}>
        <OpenDocs />
      </PlatformProvider>
      <output aria-label="Opened destination">{opened}</output>
    </TestProvider>
  );
}

it('gives components the link opener the app passes', async () => {
  const user = userEvent.setup();
  render(<AppWithOpener />);

  await user.click(screen.getByRole('button', { name: 'Open docs' }));

  expect(screen.getByLabelText('Opened destination')).toHaveTextContent(DOCS);
});

it('gives no link opener inside a provider with none', () => {
  render(
    <TestProvider>
      <PlatformProvider>
        <OpenDocs />
      </PlatformProvider>
    </TestProvider>
  );

  expect(screen.getByRole('button', { name: 'Open docs' })).toBeDisabled();
});

it('gives no link opener outside a provider', () => {
  render(<OpenDocs />);

  expect(screen.getByRole('button', { name: 'Open docs' })).toBeDisabled();
});
