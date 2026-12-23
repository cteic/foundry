// @vitest-environment jsdom
import './test-setup.js';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import { PlatformProvider, useOpenLink } from './platform.js';
import { TestProvider } from './test-provider.js';

function OpenDocs() {
  const openLink = useOpenLink();
  return (
    <button
      type="button"
      onClick={() => {
        openLink?.('https://example.com/docs');
      }}
    >
      {openLink === undefined ? 'No opener' : 'Open docs'}
    </button>
  );
}

it('gives components the link opener the app passes', async () => {
  const user = userEvent.setup();
  const openLink = vi.fn();
  render(
    <TestProvider>
      <PlatformProvider openLink={openLink}>
        <OpenDocs />
      </PlatformProvider>
    </TestProvider>
  );

  await user.click(screen.getByRole('button', { name: 'Open docs' }));

  expect(openLink).toHaveBeenCalledExactlyOnceWith('https://example.com/docs');
});

it('gives no link opener inside a provider with none', () => {
  render(
    <TestProvider>
      <PlatformProvider>
        <OpenDocs />
      </PlatformProvider>
    </TestProvider>
  );

  expect(screen.getByRole('button', { name: 'No opener' })).toBeVisible();
});

it('gives no link opener outside a provider', () => {
  render(<OpenDocs />);

  expect(screen.getByRole('button', { name: 'No opener' })).toBeVisible();
});
