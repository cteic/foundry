// @vitest-environment jsdom
import './test-setup.js';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';

import { SecretValue, type SecretValueProps } from './secret-value.js';

const KEY = 'sk_test_51HxYzAbCdEf3f9a';

function renderSecretValue(props: Partial<SecretValueProps> = {}) {
  const user = userEvent.setup();
  render(<SecretValue label="API key" value={KEY} {...props} />);
  return { user, group: screen.getByRole('group', { name: 'API key' }) };
}

it('keeps the value out of the page until it is revealed', () => {
  const { group } = renderSecretValue();

  expect(group).not.toHaveTextContent(KEY);
  expect(group).toHaveTextContent('Hidden');
});

it('shows the last characters when asked, so two keys can be told apart', () => {
  const { group } = renderSecretValue({ visibleTail: 4 });

  expect(group).toHaveTextContent('Hidden, ends with 3f9a');
  expect(group).not.toHaveTextContent('sk_test');
});

it('reveals and hides the value with a pressed toggle', async () => {
  const { user, group } = renderSecretValue();
  const toggle = screen.getByRole('button', { name: 'Show API key' });

  await user.click(toggle);

  expect(toggle).toHaveAttribute('aria-pressed', 'true');
  expect(group).toHaveTextContent(KEY);

  await user.click(toggle);

  expect(group).not.toHaveTextContent(KEY);
});

it('copies the full value without revealing it', async () => {
  const { user, group } = renderSecretValue();

  await user.click(screen.getByRole('button', { name: 'Copy API key' }));

  await expect(navigator.clipboard.readText()).resolves.toBe(KEY);
  expect(screen.getByRole('status')).toHaveTextContent('Copied');
  expect(group).not.toHaveTextContent(KEY);
});

it('leaves out the copy button when it is not copyable', () => {
  renderSecretValue({ isCopyable: false });

  expect(screen.queryByRole('button', { name: 'Copy API key' })).not.toBeInTheDocument();
});
