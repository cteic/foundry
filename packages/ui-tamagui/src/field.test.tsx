// @vitest-environment jsdom
import './test-setup.js';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import { Field, type FieldProps } from './field.js';
import { TestProvider } from './test-provider.js';

function renderField(props: Partial<FieldProps> = {}) {
  const user = userEvent.setup();
  render(
    <TestProvider>
      <Field label="Email" {...props} />
    </TestProvider>
  );
  return { user };
}

it('finds the input by its label', () => {
  renderField();

  expect(screen.getByRole('textbox', { name: 'Email' })).toBeInTheDocument();
});

it('focuses the input when the label is clicked', async () => {
  const { user } = renderField();

  await user.click(screen.getByText('Email'));

  expect(screen.getByRole('textbox', { name: 'Email' })).toHaveFocus();
});

it('reports what the user types', async () => {
  const onChangeText = vi.fn();
  const { user } = renderField({ onChangeText });

  await user.type(screen.getByRole('textbox', { name: 'Email' }), 'a@b.ie');

  expect(onChangeText).toHaveBeenLastCalledWith('a@b.ie');
});

it('describes the input with its hint', () => {
  renderField({ hint: 'We never share it' });

  expect(screen.getByRole('textbox', { name: 'Email' })).toHaveAccessibleDescription(
    'We never share it'
  );
});

it('marks the input invalid and announces the error', () => {
  renderField({ hint: 'We never share it', error: 'Enter an email address' });

  const input = screen.getByRole('textbox', { name: 'Email' });
  expect(input).toBeInvalid();
  expect(input).toHaveAccessibleDescription('We never share it Enter an email address');
  expect(screen.getByRole('alert')).toHaveTextContent('Enter an email address');
});

it('marks a required input and says so in words, not with a bare asterisk', () => {
  renderField({ required: true });

  expect(screen.getByRole('textbox', { name: 'Email (required)' })).toBeRequired();
  expect(screen.getByText('(required)', { exact: false })).toBeVisible();
});

it('stops a form submitting while a required input is empty', async () => {
  const { user } = renderField({ required: true });
  const input = screen.getByRole('textbox', { name: 'Email (required)' });

  expect(input).toHaveAttribute('required');
  expect(input).toBeInvalid();

  await user.type(input, 'a@b.ie');

  expect(input).toBeValid();
});

it('takes a translated word for required', () => {
  renderField({ required: true, requiredText: 'riachtanach' });

  expect(screen.getByRole('textbox', { name: 'Email (riachtanach)' })).toBeRequired();
  expect(screen.getByText('(riachtanach)', { exact: false })).toBeVisible();
});

it('does not take input while disabled', async () => {
  const onChangeText = vi.fn();
  const { user } = renderField({ disabled: true, onChangeText });

  await user.type(screen.getByRole('textbox', { name: 'Email' }), 'a');

  expect(screen.getByRole('textbox', { name: 'Email' })).toBeDisabled();
  expect(onChangeText).not.toHaveBeenCalled();
});
