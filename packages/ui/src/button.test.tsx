// @vitest-environment jsdom
import './test-setup.js';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it } from 'vitest';

import { Button, type ButtonProps } from './button.js';

function ExportForm({ disabled, type }: Pick<ButtonProps, 'disabled' | 'type'>) {
  const [exportCount, setExportCount] = useState(0);
  const [wasSubmitted, setWasSubmitted] = useState(false);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        setWasSubmitted(true);
      }}
    >
      <Button
        disabled={disabled}
        type={type}
        onClick={() => {
          setExportCount((count) => count + 1);
        }}
      >
        Export
      </Button>
      <p>Exports: {exportCount}</p>
      <p>{wasSubmitted ? 'Form submitted' : 'Form not submitted'}</p>
    </form>
  );
}

function renderButton(props: Pick<ButtonProps, 'disabled' | 'type'> = {}) {
  const user = userEvent.setup();
  render(<ExportForm {...props} />);
  return { user, button: screen.getByRole('button', { name: 'Export' }) };
}

it('runs its action when clicked without submitting the surrounding form', async () => {
  const { user, button } = renderButton();

  await user.click(button);

  expect(screen.getByText('Exports: 1')).toBeVisible();
  expect(screen.getByText('Form not submitted')).toBeVisible();
});

it.each(['{Enter}', ' '])('runs its action when activated with %j', async (key) => {
  const { user, button } = renderButton();

  await user.tab();
  await user.keyboard(key);

  expect(button).toHaveFocus();
  expect(screen.getByText('Exports: 1')).toBeVisible();
  expect(screen.getByText('Form not submitted')).toBeVisible();
});

it('submits the surrounding form when given type submit', async () => {
  const { user, button } = renderButton({ type: 'submit' });

  await user.click(button);

  expect(screen.getByText('Form submitted')).toBeVisible();
});

it('leaves the visible results unchanged when clicked while disabled', async () => {
  const { user, button } = renderButton({ disabled: true, type: 'submit' });

  await user.click(button);

  expect(button).toBeDisabled();
  expect(screen.getByText('Exports: 0')).toBeVisible();
  expect(screen.getByText('Form not submitted')).toBeVisible();
});
