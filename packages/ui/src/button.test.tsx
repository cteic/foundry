// @vitest-environment jsdom
import './test-setup.js';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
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

function ExportCounter() {
  const [exports, setExports] = useState(0);
  return (
    <>
      <Button
        onPress={() => {
          setExports((count) => count + 1);
        }}
      >
        Export
      </Button>
      <output>{`Exported ${String(exports)} times`}</output>
    </>
  );
}

function renderCounter() {
  const user = userEvent.setup();
  render(
    <TestProvider>
      <ExportCounter />
    </TestProvider>
  );
  return { user };
}

it('runs its action when clicked', async () => {
  const { user } = renderCounter();

  await user.click(screen.getByRole('button', { name: 'Export' }));

  expect(screen.getByRole('status')).toHaveTextContent('Exported 1 times');
});

it('runs its action once for Enter and once for Space', async () => {
  const { user } = renderCounter();

  await user.tab();
  expect(screen.getByRole('button', { name: 'Export' })).toHaveFocus();

  await user.keyboard('{Enter}');
  expect(screen.getByRole('status')).toHaveTextContent('Exported 1 times');

  await user.keyboard(' ');
  expect(screen.getByRole('status')).toHaveTextContent('Exported 2 times');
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

it('shows a disabled button with a dashed outline over a clear border, which Android can draw', () => {
  renderButton({ disabled: true });

  const style = getComputedStyle(screen.getByRole('button', { name: 'Export' }));
  expect(style.outlineStyle).toBe('dashed');
  expect(style.outlineWidth).toBe('1px');
  expect(style.borderTopColor).toBe('rgba(0, 0, 0, 0)');
});
