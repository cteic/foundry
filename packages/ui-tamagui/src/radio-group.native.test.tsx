// @vitest-environment jsdom
import './test-setup.js';

import type * as TamaguiCore from '@tamagui/core';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import { RadioGroup, RadioGroupItem, type RadioGroupProps } from './radio-group.js';
import { TestProvider } from './test-provider.js';

// Runs the native branch through the DOM. Tamagui itself still renders for the web.
vi.mock('@tamagui/core', async (importOriginal) => ({
  ...(await importOriginal<typeof TamaguiCore>()),
  isWeb: false,
}));

function renderGroup(props: Partial<RadioGroupProps> = {}) {
  const user = userEvent.setup();
  render(
    <TestProvider>
      <RadioGroup label="Delivery" {...props}>
        <RadioGroupItem value="standard" label="Standard" />
        <RadioGroupItem value="express" label="Express" />
      </RadioGroup>
    </TestProvider>
  );
  return { user, group: screen.getByRole('radiogroup') };
}

it('renders a radiogroup of pressable radios, named by the label', () => {
  const { group } = renderGroup();

  const radios = within(group).getAllByRole('radio');
  expect(radios).toHaveLength(2);
  expect(radios[0]).toHaveAttribute('aria-checked', 'false');
});

it('chooses one option at a time when pressed', async () => {
  const onValueChange = vi.fn();
  const { user } = renderGroup({ onValueChange });

  await user.click(screen.getByRole('radio', { name: 'Express' }));
  await user.click(screen.getByRole('radio', { name: 'Standard' }));

  expect(screen.getByRole('radio', { name: 'Standard' })).toHaveAttribute('aria-checked', 'true');
  expect(screen.getByRole('radio', { name: 'Express' })).toHaveAttribute('aria-checked', 'false');
  expect(onValueChange.mock.calls).toEqual([['express'], ['standard']]);
});

it('ignores presses while disabled, and says so', async () => {
  const onValueChange = vi.fn();
  const { user } = renderGroup({ disabled: true, onValueChange });

  await user.click(screen.getByRole('radio', { name: 'Express' }));

  expect(screen.getByRole('radio', { name: 'Express' })).toHaveAttribute('aria-disabled', 'true');
  expect(onValueChange).not.toHaveBeenCalled();
});

it('carries the required and invalid states and points at its error', () => {
  const { group } = renderGroup({ required: true, error: 'Choose a delivery option' });

  expect(group).toHaveAttribute('aria-required', 'true');
  expect(group).toHaveAttribute('aria-invalid', 'true');
  expect(group).toHaveAccessibleDescription('Choose a delivery option');
});

it('names the group without a required suffix when it is optional', () => {
  const { group } = renderGroup();

  expect(group).toHaveAccessibleName('Delivery');
});

it('says required in the group name, since React Native has no required state', () => {
  const { group } = renderGroup({ required: true });

  expect(group).toHaveAccessibleName('Delivery (required)');
});
