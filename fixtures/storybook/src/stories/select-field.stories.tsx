import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn } from 'storybook/test';

import { SelectField, type SelectFieldProps } from '@cteic/ui-tamagui';

const COUNTRIES = [
  { value: 'ie', label: 'Ireland' },
  { value: 'gb', label: 'United Kingdom' },
  { value: 'fr', label: 'France' },
];

/** Holds the value, as an app would, so a choice shows in the control. */
function ControlledSelect({ value: initialValue, onValueChange, ...rest }: SelectFieldProps) {
  const [value, setValue] = useState(initialValue);
  return (
    <SelectField
      {...rest}
      value={value}
      onValueChange={(next) => {
        setValue(next);
        onValueChange?.(next);
      }}
    />
  );
}

const meta = {
  title: 'Components/SelectField',
  component: SelectField,
  args: {
    label: 'Country',
    options: COUNTRIES,
    placeholder: 'Choose a country',
    onValueChange: fn(),
  },
  render: (args) => <ControlledSelect key={args.value ?? ''} {...args} />,
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 360 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof SelectField>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const select = canvas.getByRole('combobox', { name: 'Country' });
    await expect(select).toHaveValue('');
    await userEvent.selectOptions(select, 'France');
    await expect(args.onValueChange).toHaveBeenLastCalledWith('fr');
    await expect(select).toHaveValue('fr');
  },
};

export const WithValue: Story = {
  args: { value: 'gb' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('combobox', { name: 'Country' })).toHaveValue('gb');
  },
};

export const WithHint: Story = {
  args: { hint: 'Where you live' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('combobox', { name: 'Country' })).toHaveAccessibleDescription(
      'Where you live'
    );
  },
};

export const Required: Story = {
  args: { required: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('combobox', { name: 'Country (required)' })).toBeRequired();
  },
};

export const Invalid: Story = {
  args: { error: 'Choose a country' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('combobox', { name: 'Country' })).toBeInvalid();
    await expect(canvas.getByRole('alert')).toHaveTextContent('Choose a country');
  },
};

export const Disabled: Story = {
  args: { disabled: true, value: 'ie' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('combobox', { name: 'Country' })).toBeDisabled();
  },
};

export const LongText: Story = {
  args: {
    label: 'Country of residence for tax purposes',
    hint: 'A long hint that wraps onto more than one line in a narrow column under the label.',
    options: [...COUNTRIES, { value: 'gs', label: 'South Georgia and the South Sandwich Islands' }],
    value: 'gs',
  },
};

export const LongTextDark: Story = { ...LongText, globals: { theme: 'dark' } };
