// @vitest-environment jsdom
import './test-setup.js';

import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRef, useState } from 'react';
import { expect, it } from 'vitest';

import { Button } from './button.js';
import { Dialog, type DialogProps } from './dialog.js';

// jsdom has no showModal, no top layer, no inert page and no Escape-to-cancel. These tests cover
// the behaviour this package owns: mounting, naming, initial focus, focus return, and what it does
// with a cancel event and a backdrop click. The browser's own focus trap is not tested here.

type ConfirmProps = Pick<DialogProps, 'shouldCloseOnBackdropClick' | 'presentation'>;

function DeleteConfirm(props: ConfirmProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [result, setResult] = useState('Nothing chosen');
  const cancelRef = useRef<HTMLButtonElement>(null);
  function choose(choice: string) {
    setResult(choice);
    setIsOpen(false);
  }
  return (
    <>
      <Button
        variant="danger"
        onClick={() => {
          setIsOpen(true);
        }}
      >
        Delete wallet
      </Button>
      <p>{result}</p>
      <Dialog
        {...props}
        isOpen={isOpen}
        title="Delete this wallet?"
        description="You need the recovery phrase to restore it."
        initialFocusRef={cancelRef}
        onClose={() => {
          choose('Closed');
        }}
        actions={
          <>
            <Button
              ref={cancelRef}
              variant="secondary"
              onClick={() => {
                choose('Kept');
              }}
            >
              Keep wallet
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                choose('Deleted');
              }}
            >
              Delete
            </Button>
          </>
        }
      >
        <p>Balance: 12,000 sats</p>
      </Dialog>
    </>
  );
}

async function openConfirm(props: ConfirmProps = {}) {
  const user = userEvent.setup();
  render(<DeleteConfirm {...props} />);
  const trigger = screen.getByRole('button', { name: 'Delete wallet' });
  await user.click(trigger);
  return { user, trigger, dialog: screen.getByRole('dialog', { name: 'Delete this wallet?' }) };
}

it('renders nothing until it is opened', () => {
  render(<DeleteConfirm />);

  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('is named by its title and described by its description', async () => {
  const { dialog } = await openConfirm();

  expect(dialog).toHaveAccessibleName('Delete this wallet?');
  expect(dialog).toHaveAccessibleDescription('You need the recovery phrase to restore it.');
  expect(dialog).toHaveTextContent('Balance: 12,000 sats');
});

it('focuses the safe choice first, so Enter does not delete', async () => {
  const { user } = await openConfirm();

  await user.keyboard('{Enter}');

  expect(screen.getByText('Kept')).toBeVisible();
});

it('returns focus to the button that opened it', async () => {
  const { user, trigger } = await openConfirm();

  await user.click(screen.getByRole('button', { name: 'Delete' }));

  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByText('Deleted')).toBeVisible();
  expect(trigger).toHaveFocus();
});

it('closes on a cancel request, which the browser sends for Escape', async () => {
  const { dialog, trigger } = await openConfirm();

  const wasNotPrevented = fireEvent(dialog, new Event('cancel', { cancelable: true }));

  expect(wasNotPrevented).toBe(false);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByText('Closed')).toBeVisible();
  expect(trigger).toHaveFocus();
});

it('closes on a click on the backdrop', async () => {
  const { user, dialog } = await openConfirm();

  await user.click(dialog);

  expect(screen.getByText('Closed')).toBeVisible();
});

it('stays open on a click inside it', async () => {
  const { user } = await openConfirm();

  await user.click(screen.getByText('Balance: 12,000 sats'));

  expect(screen.getByRole('dialog')).toBeVisible();
});

it('stays open when a text selection drag ends on the backdrop', async () => {
  const { user, dialog } = await openConfirm();

  await user.pointer([
    { keys: '[MouseLeft>]', target: screen.getByText('Balance: 12,000 sats') },
    { keys: '[/MouseLeft]', target: dialog },
  ]);

  expect(screen.getByRole('dialog')).toBeVisible();
});

it('stays open on a backdrop click when told to', async () => {
  const { user, dialog } = await openConfirm({ shouldCloseOnBackdropClick: false });

  await user.click(dialog);

  expect(screen.getByRole('dialog')).toBeVisible();
  expect(screen.getByText('Nothing chosen')).toBeVisible();
});
