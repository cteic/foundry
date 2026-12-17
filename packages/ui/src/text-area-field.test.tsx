// @vitest-environment jsdom
import './test-setup.js';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import { TestProvider } from './test-provider.js';
import { TextAreaField, type TextAreaFieldProps } from './text-area-field.js';

function renderField(props: Partial<TextAreaFieldProps> = {}) {
  const user = userEvent.setup();
  render(
    <TestProvider>
      <TextAreaField label="Notes" {...props} />
    </TestProvider>
  );
  return { user };
}

it('labels a multi-line text box, so clicking the label focuses it', async () => {
  const { user } = renderField();

  await user.click(screen.getByText('Notes'));

  const textbox = screen.getByRole('textbox', { name: 'Notes' });
  expect(textbox).toHaveFocus();
});

it('keeps line breaks in typed text', async () => {
  const onChangeText = vi.fn();
  const { user } = renderField({ onChangeText });

  const textbox = screen.getByRole('textbox', { name: 'Notes' });
  await user.type(textbox, 'one{Enter}two');

  expect(textbox).toHaveValue('one\ntwo');
  expect(onChangeText).toHaveBeenLastCalledWith('one\ntwo');
});

it('marks the text box invalid and describes it with the hint, then the error', () => {
  renderField({ hint: 'Up to 200 characters', error: 'Enter a note' });

  const textbox = screen.getByRole('textbox', { name: 'Notes' });
  expect(textbox).toBeInvalid();
  expect(textbox).toHaveAccessibleDescription('Up to 200 characters Enter a note');
  expect(screen.getByRole('alert')).toHaveTextContent('Enter a note');
});

it('marks a required text box and says so in words', () => {
  renderField({ required: true });

  expect(screen.getByRole('textbox', { name: 'Notes (required)' })).toBeRequired();
  expect(screen.getByText('(required)', { exact: false })).toBeVisible();
});

it('stops a form submitting while a required text box is empty', async () => {
  const { user } = renderField({ required: true });
  const textbox = screen.getByRole('textbox', { name: 'Notes (required)' });

  expect(textbox).toHaveAttribute('required');
  expect(textbox).toBeInvalid();

  await user.type(textbox, 'Call back');

  expect(textbox).toBeValid();
});
