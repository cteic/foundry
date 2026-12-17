// @vitest-environment jsdom
import './test-setup.js';

import type * as TamaguiCore from '@tamagui/core';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';

import { Checkbox, type CheckboxProps } from './checkbox.js';
import { TestProvider } from './test-provider.js';

// Runs the native branch through the DOM. Tamagui itself still renders for the web.
vi.mock('@tamagui/core', async (importOriginal) => ({
  ...(await importOriginal<typeof TamaguiCore>()),
  isWeb: false,
}));

function ControlledCheckbox(props: Partial<CheckboxProps>) {
  const [isChecked, setIsChecked] = useState(false);
  return (
    <Checkbox
      label="Email me updates"
      checked={isChecked}
      onCheckedChange={setIsChecked}
      {...props}
    />
  );
}

function renderCheckbox(props: Partial<CheckboxProps> = {}) {
  const user = userEvent.setup();
  render(
    <TestProvider>
      <ControlledCheckbox {...props} />
    </TestProvider>
  );
  return { user, checkbox: screen.getByRole('checkbox') };
}

it('renders one pressable with the checkbox role, named by its label', () => {
  const { checkbox } = renderCheckbox();

  expect(checkbox).toHaveAccessibleName('Email me updates');
  expect(checkbox.tagName).not.toBe('INPUT');
  expect(checkbox).toHaveAttribute('aria-checked', 'false');
});

it('ticks and unticks when pressed anywhere on the row', async () => {
  const { user, checkbox } = renderCheckbox();

  await user.click(screen.getByText('Email me updates'));
  expect(checkbox).toHaveAttribute('aria-checked', 'true');

  await user.click(checkbox);
  expect(checkbox).toHaveAttribute('aria-checked', 'false');
});

it('ignores presses while disabled, and says so', async () => {
  const onCheckedChange = vi.fn();
  const { user, checkbox } = renderCheckbox({ disabled: true, onCheckedChange });

  await user.click(checkbox);

  expect(checkbox).toHaveAttribute('aria-disabled', 'true');
  expect(onCheckedChange).not.toHaveBeenCalled();
});

it('carries the required and invalid states and points at its error', () => {
  const { checkbox } = renderCheckbox({ required: true, error: 'Tick the box to continue' });

  expect(checkbox).toHaveAttribute('aria-required', 'true');
  expect(checkbox).toHaveAttribute('aria-invalid', 'true');
  expect(checkbox).toHaveAccessibleDescription('Tick the box to continue');
});

it('says required in its name, since React Native has no required state', () => {
  const { checkbox } = renderCheckbox({ required: true });

  expect(checkbox).toHaveAccessibleName('Email me updates (required)');
});

it('says required in the translated word the app passes', () => {
  const { checkbox } = renderCheckbox({ required: true, requiredText: 'obligatoire' });

  expect(checkbox).toHaveAccessibleName('Email me updates (obligatoire)');
});
