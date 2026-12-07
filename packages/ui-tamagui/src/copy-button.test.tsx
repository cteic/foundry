// @vitest-environment jsdom
import './test-setup.js';

import { act, render, screen, waitFor } from '@testing-library/react';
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
  await waitFor(() => {
    expect(screen.getByRole('status')).toHaveTextContent('Copied');
  });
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
  await waitFor(() => {
    expect(screen.getByRole('status')).toHaveTextContent('Copied');
  });
});

/** Records each message added to a live region, as a screen reader hears it. */
function recordAnnouncements(region: HTMLElement): string[] {
  const announced: string[] = [];
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (node.textContent !== null && node.textContent !== '') {
          announced.push(node.textContent);
        }
      }
    }
  });
  observer.observe(region, { childList: true, subtree: true });
  onTestFinished(() => {
    observer.disconnect();
  });
  return announced;
}

function deferredCopy() {
  const pending: (() => void)[] = [];
  const copy = () =>
    new Promise<void>((resolve) => {
      pending.push(resolve);
    });
  function finish(index: number) {
    act(() => {
      pending[index]?.();
    });
  }
  return { copy, finish };
}

it('announces a second copy within the reset delay', async () => {
  const { user, button } = renderCopyButton();
  const announced = recordAnnouncements(screen.getByRole('status'));

  await user.click(button);
  await user.click(button);

  await waitFor(() => {
    expect(announced).toEqual(['Copied', 'Copied']);
  });
});

it('announces a second copy within the reset delay through a PlatformProvider', async () => {
  const { user } = renderInPlatform(<CopyButton value={HASH} label="Copy hash" />);
  const announced = recordAnnouncements(screen.getByRole('status'));

  await user.click(screen.getByRole('button', { name: 'Copy hash' }));
  await user.click(screen.getByRole('button', { name: 'Copy hash' }));

  await waitFor(() => {
    expect(announced).toEqual(['Copied', 'Copied']);
  });
});

it('keeps a later result up for the full reset delay when copies overlap', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  onTestFinished(() => {
    vi.useRealTimers();
  });
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) });
  const { copy, finish } = deferredCopy();
  render(
    <TestProvider>
      <CopyButton value={HASH} label="Copy hash" resetAfterMs={60_000} copy={copy} />
    </TestProvider>
  );
  await user.click(screen.getByRole('button', { name: 'Copy hash' }));
  await user.click(screen.getByRole('button', { name: 'Copy hash' }));

  finish(0);
  await act(() => vi.advanceTimersByTimeAsync(36_000));
  finish(1);
  await act(() => vi.advanceTimersByTimeAsync(24_000));

  await waitFor(() => {
    expect(screen.getByRole('status')).toHaveTextContent('Copied');
  });
});

it('says nothing when a copy finishes after its button is gone', async () => {
  const { copy, finish } = deferredCopy();
  const user = userEvent.setup();
  const { rerender } = render(
    <TestProvider>
      <PlatformProvider>
        <CopyButton value={HASH} label="Copy hash" copy={copy} />
      </PlatformProvider>
    </TestProvider>
  );
  await user.click(screen.getByRole('button', { name: 'Copy hash' }));

  rerender(
    <TestProvider>
      <PlatformProvider />
    </TestProvider>
  );
  finish(0);
  await act(() => Promise.resolve());

  expect(screen.getByRole('status')).toHaveTextContent('');
});

it('clears the status message after the reset delay', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  onTestFinished(() => {
    vi.useRealTimers();
  });
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) });
  render(
    <TestProvider>
      <CopyButton value={HASH} label="Copy hash" resetAfterMs={60_000} />
    </TestProvider>
  );
  await user.click(screen.getByRole('button', { name: 'Copy hash' }));
  await waitFor(() => {
    expect(screen.getByRole('status')).toHaveTextContent('Copied');
  });

  act(() => {
    vi.advanceTimersByTime(60_000);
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
  await waitFor(() => {
    expect(screen.getByRole('status')).toHaveTextContent('Copied');
  });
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
  await waitFor(() => {
    expect(screen.getByRole('status')).toHaveTextContent('Copied');
  });
});
