// @vitest-environment jsdom
import './test-setup.js';

import { act, render, screen } from '@testing-library/react';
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
