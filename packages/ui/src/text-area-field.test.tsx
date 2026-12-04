// @vitest-environment jsdom
import './test-setup.js';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';

import { TextAreaField, type TextAreaFieldProps } from './text-area-field.js';

function renderTextArea(props: Partial<TextAreaFieldProps> = {}) {
  const user = userEvent.setup();
  render(<TextAreaField label="Notes" {...props} />);
  return { user, textArea: screen.getByRole('textbox', { name: 'Notes' }) };
}

it('labels a multi-line text box, so clicking the label focuses it', async () => {
  const { user, textArea } = renderTextArea();

  await user.click(screen.getByText('Notes'));

  expect(textArea).toHaveFocus();
  expect(textArea).toHaveProperty('tagName', 'TEXTAREA');
});

it('keeps line breaks in typed text', async () => {
  const { user, textArea } = renderTextArea();

  await user.type(textArea, 'first{Enter}second');

  expect(textArea).toHaveValue('first\nsecond');
});

it('marks the text box invalid and reads out the hint, then the error', () => {
  const { textArea } = renderTextArea({ hint: 'Paste the raw text.', error: 'Enter some text.' });

  expect(textArea).toBeInvalid();
  expect(textArea).toHaveAccessibleDescription('Paste the raw text. Enter some text.');
});

it('marks a required text box as required', () => {
  const { textArea } = renderTextArea({ required: true });

  expect(textArea).toBeRequired();
});

it('exposes an error even when the caller sets aria-invalid to false', () => {
  const { textArea } = renderTextArea({ error: 'Enter a note.', 'aria-invalid': false });

  expect(textArea).toBeInvalid();
});

it('preserves the caller’s aria-invalid value without an error message', () => {
  const { textArea } = renderTextArea({ 'aria-invalid': 'spelling' });

  expect(textArea).toHaveAttribute('aria-invalid', 'spelling');
  expect(textArea).not.toHaveAttribute('aria-describedby');
});
