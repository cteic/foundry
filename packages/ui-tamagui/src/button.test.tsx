// @vitest-environment jsdom
import './test-setup.js';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import { Button, type ButtonProps } from './button.js';
import { TestProvider } from './test-provider.js';

function renderButton(props: Partial<ButtonProps> = {}) {
  const onPress = vi.fn();
  const user = userEvent.setup();
  render(
    <TestProvider>
      <form aria-label="Export">
        <Button onPress={onPress} {...props}>
          Export
        </Button>
      </form>
    </TestProvider>
  );
  return { onPress, user };
}

it('runs its action when clicked', async () => {
  const { onPress, user } = renderButton();

  await user.click(screen.getByRole('button', { name: 'Export' }));

  expect(onPress).toHaveBeenCalledTimes(1);
});

it('runs its action from the keyboard', async () => {
  const { onPress, user } = renderButton();

  await user.tab();
  await user.keyboard('{Enter}');
  await user.keyboard(' ');

  expect(screen.getByRole('button', { name: 'Export' })).toHaveFocus();
  expect(onPress).toHaveBeenCalledTimes(2);
});

it('does not submit the surrounding form', async () => {
  const { user } = renderButton();
  const onSubmit = vi.fn((event: SubmitEvent) => {
    event.preventDefault();
  });
  screen.getByRole('form', { name: 'Export' }).addEventListener('submit', onSubmit);

  await user.click(screen.getByRole('button', { name: 'Export' }));

  expect(onSubmit).not.toHaveBeenCalled();
});

it('ignores clicks while disabled', async () => {
  const { onPress, user } = renderButton({ disabled: true });

  await user.click(screen.getByRole('button', { name: 'Export' }));

  expect(screen.getByRole('button', { name: 'Export' })).toBeDisabled();
  expect(onPress).not.toHaveBeenCalled();
});

it('renders a native button element on the web', () => {
  renderButton();

  expect(screen.getByRole('button', { name: 'Export' }).tagName).toBe('BUTTON');
});
