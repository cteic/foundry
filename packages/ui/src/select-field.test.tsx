// @vitest-environment jsdom
import './test-setup.js';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';

import { SelectField, type SelectFieldProps } from './select-field.js';

function renderSelect(props: Partial<SelectFieldProps> = {}) {
  const user = userEvent.setup();
  render(
    <SelectField label="Network" defaultValue="main" {...props}>
      <option value="main">Main</option>
      <option value="test">Test</option>
    </SelectField>
  );
  return { user, select: screen.getByRole('combobox', { name: 'Network' }) };
}

it('labels the select and changes value when the user picks an option', async () => {
  const { user, select } = renderSelect();

  await user.selectOptions(select, 'Test');

  expect(select).toHaveValue('test');
});

it('describes the select with its hint', () => {
  const { select } = renderSelect({ hint: 'Sets the address format.' });

  expect(select).toHaveAccessibleDescription('Sets the address format.');
  expect(select).toBeValid();
});

it('marks the select invalid and reads out the error', () => {
  const { select } = renderSelect({ error: 'Choose a network.' });

  expect(select).toBeInvalid();
  expect(select).toHaveAccessibleDescription('Choose a network.');
});

it('exposes an error even when the caller sets aria-invalid to false', () => {
  const { select } = renderSelect({ error: 'Choose a network.', 'aria-invalid': false });

  expect(select).toBeInvalid();
});

it('preserves the caller’s aria-invalid value without an error message', () => {
  const { select } = renderSelect({ 'aria-invalid': true });

  expect(select).toBeInvalid();
  expect(select).not.toHaveAttribute('aria-describedby');
});
