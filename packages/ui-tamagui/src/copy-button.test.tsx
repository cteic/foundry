// @vitest-environment jsdom
import './test-setup.js';

import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { expect, it, onTestFinished, vi } from 'vitest';

import { CopyButton, type CopyButtonProps } from './copy-button.js';
import { PlatformProvider, type PlatformProviderProps } from './platform.js';
import { TestProvider } from './test-provider.js';

const HASH = '0x71c7656ec7ab88b098defb751b7401b5f6d8976f';

function renderCopyButton(props: Partial<CopyButtonProps> = {}) {
  const user = userEvent.setup();
  render(
    <TestProvider>
      <CopyButton value={HASH} label="Copy hash" {...props} />
    </TestProvider>
  );
  return { user, button: screen.getByRole('button', { name: 'Copy hash' }) };
}

function renderInPlatform(children: ReactNode, props: PlatformProviderProps = {}) {
  const user = userEvent.setup();
  render(
    <TestProvider>
      <PlatformProvider {...props}>{children}</PlatformProvider>
    </TestProvider>
  );
  return { user };
}

it('copies the value to the clipboard and announces it', async () => {
  const { user, button } = renderCopyButton();

  await user.click(button);

  await expect(navigator.clipboard.readText()).resolves.toBe(HASH);
  expect(screen.getByRole('status')).toHaveTextContent('Copied');
});

it('announces a failure when the copy is refused', async () => {
  const { user, button } = renderCopyButton({
    copy: () => Promise.reject(new Error('Permission denied')),
  });

  await user.click(button);

  expect(screen.getByRole('status')).toHaveTextContent('Could not copy');
});

it('copies from the keyboard and keeps focus on the button', async () => {
  const { user, button } = renderCopyButton();

  await user.tab();
  await user.keyboard('{Enter}');

  expect(button).toHaveFocus();
  expect(screen.getByRole('status')).toHaveTextContent('Copied');
});

it('announces a second copy by replacing the message node', async () => {
  const { user, button } = renderCopyButton();
  await user.click(button);
  const first = screen.getByText('Copied');

  await user.click(button);

  expect(screen.getByText('Copied')).not.toBe(first);
});

it('clears the status message after the reset delay', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  onTestFinished(() => {
    vi.useRealTimers();
  });
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) });
  render(
    <TestProvider>
      <CopyButton value={HASH} label="Copy hash" resetAfterMs={1000} />
    </TestProvider>
  );
  await user.click(screen.getByRole('button', { name: 'Copy hash' }));
  expect(screen.getByRole('status')).toHaveTextContent('Copied');

  act(() => {
    vi.advanceTimersByTime(1000);
  });

  expect(screen.getByRole('status')).toHaveTextContent('');
});

it('adds context after the visible text, so rows of buttons get distinct names', () => {
  render(
    <TestProvider>
      <CopyButton value="a" label="Copy address" context="of output 1" />
      <CopyButton value="b" label="Copy address" context="of output 2" />
    </TestProvider>
  );

  expect(screen.getByRole('button', { name: 'Copy address of output 1' })).toHaveTextContent(
    'Copy address'
  );
  expect(screen.getByRole('button', { name: 'Copy address of output 2' })).toBeVisible();
});

it('shares one live region between every button inside a PlatformProvider', async () => {
  const { user } = renderInPlatform(
    <>
      <CopyButton value="a" label="Copy address" context="of output 1" />
      <CopyButton value="b" label="Copy address" context="of output 2" />
      <CopyButton value="c" label="Copy address" context="of output 3" />
    </>
  );

  await user.click(screen.getByRole('button', { name: 'Copy address of output 2' }));

  expect(screen.getAllByRole('status')).toHaveLength(1);
  expect(screen.getByRole('status')).toHaveTextContent('Copied');
  await expect(navigator.clipboard.readText()).resolves.toBe('b');
});

it('announces a failure through the shared live region', async () => {
  const { user } = renderInPlatform(
    <CopyButton value="a" label="Copy" copy={() => Promise.reject(new Error('Denied'))} />
  );

  await user.click(screen.getByRole('button', { name: 'Copy' }));

  expect(screen.getByRole('status')).toHaveTextContent('Could not copy');
});

it('writes with the clipboard writer the platform provides', async () => {
  const copyText = vi.fn(() => Promise.resolve());
  const { user } = renderInPlatform(<CopyButton value={HASH} />, { copyText });

  await user.click(screen.getByRole('button', { name: 'Copy' }));

  expect(copyText).toHaveBeenCalledWith(HASH);
  expect(screen.getByRole('status')).toHaveTextContent('Copied');
});
