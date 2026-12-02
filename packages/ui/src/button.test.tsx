// @vitest-environment jsdom
import './test-setup.js';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import { Button, type ButtonProps } from './button.js';

function renderButton(props: Partial<ButtonProps> = {}) {
  const onClick = vi.fn();
  const user = userEvent.setup();
  render(
    <form aria-label="Export">
      <Button onClick={onClick} {...props}>
        Export
      </Button>
    </form>
  );
  return { onClick, user };
}

it('runs its action when clicked', async () => {
  const { onClick, user } = renderButton();

  await user.click(screen.getByRole('button', { name: 'Export' }));

  expect(onClick).toHaveBeenCalledTimes(1);
});

it('runs its action from the keyboard', async () => {
  const { onClick, user } = renderButton();

  await user.tab();
  await user.keyboard('{Enter}');
  await user.keyboard(' ');

  expect(screen.getByRole('button', { name: 'Export' })).toHaveFocus();
  expect(onClick).toHaveBeenCalledTimes(2);
});

it('does not submit the surrounding form unless asked to', async () => {
  const { user } = renderButton();
  const onSubmit = vi.fn((event: SubmitEvent) => {
    event.preventDefault();
  });
  screen.getByRole('form', { name: 'Export' }).addEventListener('submit', onSubmit);

  await user.click(screen.getByRole('button', { name: 'Export' }));

  expect(onSubmit).not.toHaveBeenCalled();
});

it('ignores clicks while disabled', async () => {
  const { onClick, user } = renderButton({ disabled: true });

  await user.click(screen.getByRole('button', { name: 'Export' }));

  expect(screen.getByRole('button', { name: 'Export' })).toBeDisabled();
  expect(onClick).not.toHaveBeenCalled();
});
