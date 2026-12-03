// @vitest-environment jsdom
import './test-setup.js';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';

import { AnnouncerProvider, useAnnouncer } from './announcer.js';
import { Button } from './button.js';

function SaveButton() {
  const announce = useAnnouncer();
  return (
    <>
      <Button
        onClick={() => {
          announce?.('Saved');
        }}
      >
        Save
      </Button>
      <p>{announce === undefined ? 'No announcer' : 'Announcer ready'}</p>
    </>
  );
}

it('reads an app message through the shared live region', async () => {
  const user = userEvent.setup();
  render(
    <AnnouncerProvider>
      <SaveButton />
    </AnnouncerProvider>
  );

  await user.click(screen.getByRole('button', { name: 'Save' }));

  expect(screen.getByRole('status')).toHaveTextContent('Saved');
});

it('reads the same message again when it repeats', async () => {
  const user = userEvent.setup();
  render(
    <AnnouncerProvider>
      <SaveButton />
    </AnnouncerProvider>
  );
  const button = screen.getByRole('button', { name: 'Save' });
  await user.click(button);
  const first = screen.getByText('Saved');

  await user.click(button);

  expect(screen.getByText('Saved')).not.toBe(first);
});

it('gives no announcer outside a provider, so the caller can fall back', () => {
  render(<SaveButton />);

  expect(screen.getByText('No announcer')).toBeVisible();
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
});
