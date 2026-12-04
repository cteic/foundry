// @vitest-environment jsdom
import './test-setup.js';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';

import { Field, type FieldProps } from './field.js';

function renderField(props: Partial<FieldProps> = {}) {
  const user = userEvent.setup();
  render(<Field label="Email" type="email" {...props} />);
  return { user, input: screen.getByRole('textbox', { name: 'Email' }) };
}

it('labels the input, so clicking the label focuses it', async () => {
  const { user, input } = renderField();

  await user.click(screen.getByText('Email'));

  expect(input).toHaveFocus();
});

it('takes typed text', async () => {
  const { user, input } = renderField();

  await user.type(input, 'pat@example.com');

  expect(input).toHaveValue('pat@example.com');
});

it('describes the input with its hint', () => {
  const { input } = renderField({ hint: 'We only use it for receipts.' });

  expect(input).toHaveAccessibleDescription('We only use it for receipts.');
  expect(input).toBeValid();
});

it('marks the input invalid and reads out the error after the hint', () => {
  const { input } = renderField({ hint: 'Work address.', error: 'Enter a valid email.' });

  expect(input).toBeInvalid();
  expect(input).toHaveAccessibleDescription('Work address. Enter a valid email.');
});

it('keeps a description the caller links in', () => {
  render(
    <>
      <p id="extra">Shown on invoices.</p>
      <Field label="Name" aria-describedby="extra" error="Enter a name." />
    </>
  );

  expect(screen.getByRole('textbox', { name: 'Name' })).toHaveAccessibleDescription(
    'Enter a name. Shown on invoices.'
  );
});

it('marks a required input as required without adding the asterisk to its name', () => {
  const { input } = renderField({ required: true });

  expect(input).toBeRequired();
});

it('exposes an error even when the caller sets aria-invalid to false', () => {
  const { input } = renderField({ error: 'Enter a valid email.', 'aria-invalid': false });

  expect(input).toHaveAttribute('aria-invalid', 'true');
  expect(input).toHaveAccessibleDescription('Enter a valid email.');
});

it('preserves the caller’s aria-invalid value without an error message', () => {
  const { input } = renderField({ error: '', 'aria-invalid': 'grammar' });

  expect(input).toHaveAttribute('aria-invalid', 'grammar');
  expect(input).not.toHaveAttribute('aria-describedby');
});
