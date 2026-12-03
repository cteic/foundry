// @vitest-environment jsdom
import './test-setup.js';

import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it, onTestFinished, vi } from 'vitest';

import { AnnouncerProvider } from './announcer.js';
import { CopyButton, type CopyButtonProps } from './copy-button.js';

const HASH = '0x71c7656ec7ab88b098defb751b7401b5f6d8976f';

function renderCopyButton(props: Partial<CopyButtonProps> = {}) {
  const user = userEvent.setup();
  render(<CopyButton value={HASH} label="Copy hash" {...props} />);
  return { user, button: screen.getByRole('button', { name: 'Copy hash' }) };
}

it('copies the value to the clipboard and announces it', async () => {
  const { user, button } = renderCopyButton();

  await user.click(button);

  await expect(navigator.clipboard.readText()).resolves.toBe(HASH);
  expect(screen.getByRole('status')).toHaveTextContent('Copied');
});

it('announces a failure when the browser refuses the copy', async () => {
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

it('clears the status message after the reset delay', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  onTestFinished(() => {
    vi.useRealTimers();
  });
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) });
  render(<CopyButton value={HASH} label="Copy hash" resetAfterMs={1000} />);
  await user.click(screen.getByRole('button', { name: 'Copy hash' }));
  expect(screen.getByRole('status')).toHaveTextContent('Copied');

  act(() => {
    vi.advanceTimersByTime(1000);
  });

  expect(screen.getByRole('status')).toBeEmptyDOMElement();
});

it('keeps the latest result visible for the full delay when copies overlap', async () => {
  vi.useFakeTimers();
  onTestFinished(() => {
    vi.useRealTimers();
  });
  const copy = vi
    .fn<() => Promise<void>>()
    .mockResolvedValueOnce(undefined)
    .mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          setTimeout(() => {
            reject(new Error('Permission denied'));
          }, 500);
        })
    );
  render(<CopyButton value={HASH} copy={copy} resetAfterMs={1000} />);
  const button = screen.getByRole('button', { name: 'Copy' });
  const status = screen.getByRole('status');

  fireEvent.click(button);
  fireEvent.click(button);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
  expect(status).toHaveTextContent('Copied');

  await act(async () => {
    await vi.advanceTimersByTimeAsync(500);
  });

  act(() => {
    vi.advanceTimersByTime(999);
  });
  expect(status).toHaveTextContent('Could not copy');

  act(() => {
    vi.advanceTimersByTime(1);
  });
  expect(status).toBeEmptyDOMElement();
});

it('adds hidden context after the visible text, so rows of buttons get distinct names', () => {
  render(
    <>
      <CopyButton value="a" label="Copy address" context="of output 1" />
      <CopyButton value="b" label="Copy address" context="of output 2" />
    </>
  );

  const names = screen.getAllByRole('button').map((button) => button.textContent);

  expect(screen.getByRole('button', { name: 'Copy address of output 1' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Copy address of output 2' })).toBeVisible();
  expect(names).toEqual(['Copy address of output 1', 'Copy address of output 2']);
});

it('shares one live region between every button inside an AnnouncerProvider', async () => {
  const user = userEvent.setup();
  render(
    <AnnouncerProvider>
      <CopyButton value="a" label="Copy address" context="of output 1" />
      <CopyButton value="b" label="Copy address" context="of output 2" />
      <CopyButton value="c" label="Copy address" context="of output 3" />
    </AnnouncerProvider>
  );

  await user.click(screen.getByRole('button', { name: 'Copy address of output 2' }));

  expect(screen.getAllByRole('status')).toHaveLength(1);
  expect(screen.getByRole('status')).toHaveTextContent('Copied');
  await expect(navigator.clipboard.readText()).resolves.toBe('b');
});

it('announces a failure through the shared live region', async () => {
  const user = userEvent.setup();
  render(
    <AnnouncerProvider>
      <CopyButton value="a" label="Copy" copy={() => Promise.reject(new Error('Denied'))} />
    </AnnouncerProvider>
  );

  await user.click(screen.getByRole('button', { name: 'Copy' }));

  expect(screen.getByRole('status')).toHaveTextContent('Could not copy');
});

function CopyWithCallbacks({ copy }: Pick<CopyButtonProps, 'copy'>) {
  const [log, setLog] = useState('Nothing yet');
  return (
    <>
      <CopyButton
        value={HASH}
        label="Copy hash"
        size="md"
        copy={copy}
        onCopied={(value) => {
          setLog(`Copied ${value.slice(0, 6)}`);
        }}
        onCopyError={(error) => {
          setLog(error instanceof Error ? `Failed: ${error.message}` : 'Failed');
        }}
      />
      <p>{log}</p>
    </>
  );
}

it('tells the page when the value reached the clipboard', async () => {
  const user = userEvent.setup();
  render(<CopyWithCallbacks copy={undefined} />);

  await user.click(screen.getByRole('button', { name: 'Copy hash' }));

  expect(screen.getByText('Copied 0x71c7')).toBeVisible();
});

it('passes the reason to the page when the browser refuses the copy', async () => {
  const user = userEvent.setup();
  render(<CopyWithCallbacks copy={() => Promise.reject(new Error('Permission denied'))} />);

  await user.click(screen.getByRole('button', { name: 'Copy hash' }));

  expect(screen.getByText('Failed: Permission denied')).toBeVisible();
  expect(screen.getByRole('status')).toHaveTextContent('Could not copy');
});
