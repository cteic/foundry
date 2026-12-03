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

function SaveForm() {
  const [saveCount, setSaveCount] = useState(0);
  const [submitCount, setSubmitCount] = useState(0);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        setSubmitCount((count) => count + 1);
      }}
    >
      <label>
        Name <input name="name" />
      </label>
      <Button
        type="submit"
        isLoading={saveCount > 0}
        onClick={() => {
          setSaveCount((count) => count + 1);
        }}
      >
        Save
      </Button>
      <p>Saves: {saveCount}</p>
      <p>Submits: {submitCount}</p>
    </form>
  );
}

it('keeps focus, its name and a busy state while loading, and ignores further presses', async () => {
  const user = userEvent.setup();
  render(<SaveForm />);
  const button = screen.getByRole('button', { name: 'Save' });
  await user.click(button);
  expect(screen.getByText('Submits: 1')).toBeVisible();

  await user.keyboard('{Enter}');
  await user.click(button);

  expect(button).toHaveFocus();
  expect(button).toBeEnabled();
  expect(button).toHaveAttribute('aria-busy', 'true');
  expect(button).toHaveAttribute('aria-disabled', 'true');
  expect(button).toHaveAccessibleName('Save');
  expect(screen.getByText('Saves: 1')).toBeVisible();
  expect(screen.getByText('Submits: 1')).toBeVisible();
});

it('does not submit its form from the Enter key in a field while loading', async () => {
  const user = userEvent.setup();
  render(<SaveForm />);
  await user.click(screen.getByRole('button', { name: 'Save' }));

  await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Pat{Enter}');

  expect(screen.getByText('Saves: 1')).toBeVisible();
  expect(screen.getByText('Submits: 1')).toBeVisible();
});

it('shows no status of its own while loading, so only the page decides what is announced', () => {
  render(<Button isLoading>Save</Button>);

  expect(screen.queryByRole('status')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Save' })).toHaveAttribute('aria-busy', 'true');
});
