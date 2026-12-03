// @vitest-environment jsdom
import './test-setup.js';

import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, onTestFinished, vi } from 'vitest';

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
