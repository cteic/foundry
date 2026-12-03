// @vitest-environment jsdom
import './test-setup.js';

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it } from 'vitest';

import { Button } from './button.js';
import { Notice, type NoticeTone } from './notice.js';

it('interrupts with an alert for the danger tone and reads the tone word first', () => {
  render(<Notice tone="danger" title="Payment failed" />);

  expect(screen.getByRole('alert')).toHaveTextContent('Error: Payment failed');
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
});

it.each<NoticeTone>(['info', 'success', 'warning'])('waits its turn as a status for %s', (tone) => {
  render(<Notice tone={tone}>Synced a minute ago.</Notice>);

  expect(screen.getByRole('status')).toHaveTextContent('Synced a minute ago.');
});

it('puts the tone word before the message when there is no title', () => {
  render(<Notice tone="warning">Check the amount before you send.</Notice>);

  expect(screen.getByRole('status')).toHaveTextContent(
    'Warning: Check the amount before you send.'
  );
});

it('renders no live region when it is not live', () => {
  render(
    <Notice tone="danger" isLive={false} title="Read only">
      This wallet cannot send.
    </Notice>
  );

  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.getByText('This wallet cannot send.')).toBeVisible();
});

it('renders the title as a heading at the level given', () => {
  render(<Notice tone="info" title="Backup due" headingLevel={3} />);

  expect(screen.getByRole('heading', { level: 3, name: 'Information: Backup due' })).toBeVisible();
});

function RetryNotice() {
  const [attempts, setAttempts] = useState(0);
  return (
    <Notice
      tone="danger"
      title="Could not load activity"
      actions={
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            setAttempts((count) => count + 1);
          }}
        >
          Retry
        </Button>
      }
    >
      Attempts: {attempts}
    </Notice>
  );
}

it('runs its action from the keyboard', async () => {
  const user = userEvent.setup();
  render(<RetryNotice />);
  const alert = screen.getByRole('alert');

  await user.tab();
  await user.keyboard('{Enter}');

  expect(within(alert).getByRole('button', { name: 'Retry' })).toHaveFocus();
  expect(alert).toHaveTextContent('Attempts: 1');
});
