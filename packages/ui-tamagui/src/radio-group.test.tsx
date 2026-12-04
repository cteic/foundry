// @vitest-environment jsdom
import './test-setup.js';

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { RadioGroup, RadioGroupItem, type RadioGroupProps } from './radio-group.js';
import { TestProvider } from './test-provider.js';

function DeliveryGroup(props: Partial<RadioGroupProps>) {
  const [value, setValue] = useState<string | undefined>(undefined);
  return (
    <RadioGroup label="Delivery" value={value} onValueChange={setValue} {...props}>
      <RadioGroupItem value="standard" label="Standard" />
      <RadioGroupItem value="express" label="Express" />
      <RadioGroupItem value="collect" label="Collect in store" />
    </RadioGroup>
  );
}

function renderGroup(props: Partial<RadioGroupProps> = {}) {
  const user = userEvent.setup();
  render(
    <TestProvider>
      <DeliveryGroup {...props} />
    </TestProvider>
  );
  return { user, group: screen.getByRole('group', { name: 'Delivery' }) };
}

describe('RadioGroup on the web', () => {
  it('renders a fieldset named by its legend, holding real radio inputs', () => {
    const { group } = renderGroup();

    expect(group.tagName).toBe('FIELDSET');
    const radios = within(group).getAllByRole('radio');
    expect(radios.map((radio) => radio.tagName)).toEqual(['INPUT', 'INPUT', 'INPUT']);
    expect(within(group).getByRole('radio', { name: 'Express' })).not.toBeChecked();
  });

  it('chooses an option when the person clicks it or its label', async () => {
    const { user } = renderGroup();

    await user.click(screen.getByText('Express'));
    expect(screen.getByRole('radio', { name: 'Express' })).toBeChecked();

    await user.click(screen.getByRole('radio', { name: 'Standard' }));
    expect(screen.getByRole('radio', { name: 'Standard' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Express' })).not.toBeChecked();
  });

  it('moves and chooses with the arrow keys, as browser radios do', async () => {
    const onValueChange = vi.fn();
    const { user } = renderGroup({ defaultValue: 'standard', value: undefined, onValueChange });

    await user.tab();
    expect(screen.getByRole('radio', { name: 'Standard' })).toHaveFocus();
    await user.keyboard('{ArrowDown}');

    expect(screen.getByRole('radio', { name: 'Express' })).toHaveFocus();
    expect(screen.getByRole('radio', { name: 'Express' })).toBeChecked();
    expect(onValueChange).toHaveBeenLastCalledWith('express');

    await user.keyboard('{ArrowUp}');
    expect(screen.getByRole('radio', { name: 'Standard' })).toBeChecked();
  });

  it('gives every radio the same form name', () => {
    renderGroup({ name: 'delivery' });

    for (const radio of screen.getAllByRole('radio')) {
      expect(radio).toHaveAttribute('name', 'delivery');
    }
  });

  it('shows disabled radios with a dashed outline over a clear border, which Android can draw', () => {
    renderGroup({ disabled: true });

    for (const radio of screen.getAllByRole('radio')) {
      const style = getComputedStyle(radio);
      expect(style.outlineStyle).toBe('dashed');
      expect(style.borderTopColor).toBe('rgba(0, 0, 0, 0)');
    }
  });

  it('turns off every option when the group is disabled', async () => {
    const onValueChange = vi.fn();
    const { user } = renderGroup({ disabled: true, onValueChange });

    await user.click(screen.getByRole('radio', { name: 'Express' }));

    for (const radio of screen.getAllByRole('radio')) {
      expect(radio).toBeDisabled();
    }
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('turns off one option and skips it', async () => {
    const user = userEvent.setup();
    render(
      <TestProvider>
        <RadioGroup label="Delivery" defaultValue="standard">
          <RadioGroupItem value="standard" label="Standard" />
          <RadioGroupItem value="express" label="Express" disabled />
          <RadioGroupItem value="collect" label="Collect in store" />
        </RadioGroup>
      </TestProvider>
    );

    expect(screen.getByRole('radio', { name: 'Express' })).toBeDisabled();
    await user.tab();
    await user.keyboard('{ArrowDown}');

    expect(screen.getByRole('radio', { name: 'Collect in store' })).toBeChecked();
  });

  it('says required in words, requires a choice and describes the group with its hint and error', () => {
    const { group } = renderGroup({
      required: true,
      hint: 'Express arrives the next day',
      error: 'Choose a delivery option',
    });

    expect(within(group).getByText('(required)', { exact: false })).toBeVisible();
    expect(screen.getByRole('radio', { name: 'Standard' })).toBeRequired();
    expect(group).toHaveAccessibleDescription(
      'Express arrives the next day Choose a delivery option'
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Choose a delivery option');
  });
});
