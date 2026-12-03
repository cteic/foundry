// @vitest-environment jsdom
import './test-setup.js';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, onTestFinished, vi } from 'vitest';

import { SecretField, type SecretFieldProps } from './secret-field.js';

function renderSecretField(props: Partial<SecretFieldProps> = {}) {
  const user = userEvent.setup();
  render(<SecretField label="Recovery word" {...props} />);
  return {
    user,
    input: screen.getByLabelText('Recovery word'),
    toggle: screen.getByRole('button', { name: 'Show Recovery word' }),
  };
}

it('masks the value and keeps the browser from changing or spellchecking it', () => {
  const { input } = renderSecretField();

  expect(input).toHaveAttribute('type', 'password');
  expect(input).toHaveAttribute('autocomplete', 'off');
  expect(input).toHaveAttribute('autocapitalize', 'none');
  expect(input).toHaveAttribute('autocorrect', 'off');
  expect(input).toHaveAttribute('spellcheck', 'false');
});

it('reveals and hides the value with a toggle button that keeps focus', async () => {
  const { user, input, toggle } = renderSecretField();
  await user.type(input, 'abandon');

  await user.click(toggle);

  expect(toggle).toHaveAttribute('aria-pressed', 'true');
  expect(toggle).toHaveFocus();
  expect(input).toHaveAttribute('type', 'text');
  expect(input).toHaveValue('abandon');

  await user.click(toggle);

  expect(toggle).toHaveAttribute('aria-pressed', 'false');
  expect(input).toHaveAttribute('type', 'password');
});

it('reveals from the keyboard after tabbing past the input', async () => {
  const { user, input, toggle } = renderSecretField();

  await user.tab();
  expect(input).toHaveFocus();
  await user.tab();
  await user.keyboard(' ');

  expect(toggle).toHaveFocus();
  expect(input).toHaveAttribute('type', 'text');
});

it('describes the input with its hint and error', () => {
  const { input } = renderSecretField({ hint: 'Word 3 of 24.', error: 'Not in the word list.' });

  expect(input).toBeInvalid();
  expect(input).toHaveAccessibleDescription('Word 3 of 24. Not in the word list.');
});

it('lets a password field ask the password manager for the saved password', () => {
  const { input } = renderSecretField({ autoComplete: 'current-password' });

  expect(input).toHaveAttribute('autocomplete', 'current-password');
});

it('writes nothing to the console while the secret is typed and revealed', async () => {
  const methods: ('log' | 'info' | 'warn' | 'error' | 'debug')[] = [
    'log',
    'info',
    'warn',
    'error',
    'debug',
  ];
  const spies = methods.map((method) => vi.spyOn(console, method));
  onTestFinished(() => {
    vi.restoreAllMocks();
  });
  const { user, input, toggle } = renderSecretField();

  await user.type(input, 'abandon');
  await user.click(toggle);

  expect(spies.flatMap((spy) => spy.mock.calls)).toEqual([]);
});
