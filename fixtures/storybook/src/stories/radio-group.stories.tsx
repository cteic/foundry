import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';

import { RadioGroup, RadioGroupItem } from '@cteic/ui-tamagui';

const meta = {
  title: 'Components/RadioGroup',
  component: RadioGroup,
  args: {
    label: 'Delivery',
    onValueChange: fn(),
    children: [
      <RadioGroupItem key="standard" value="standard" label="Standard" />,
      <RadioGroupItem key="express" value="express" label="Express" />,
      <RadioGroupItem key="collect" value="collect" label="Collect in store" />,
    ],
  },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 360 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof RadioGroup>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByRole('group', { name: 'Delivery' })).toBeVisible();
    await userEvent.click(canvas.getByRole('radio', { name: 'Express' }));
    await expect(canvas.getByRole('radio', { name: 'Express' })).toBeChecked();
    await expect(args.onValueChange).toHaveBeenLastCalledWith('express');
  },
};

export const WithValue: Story = {
  args: { defaultValue: 'collect' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('radio', { name: 'Collect in store' })).toBeChecked();
  },
};

export const RequiredWithError: Story = {
  args: {
    required: true,
    hint: 'Express arrives the next day',
    error: 'Choose a delivery option',
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('radio', { name: 'Standard' })).toBeRequired();
    await expect(canvas.getByRole('alert')).toHaveTextContent('Choose a delivery option');
  },
};

export const Disabled: Story = {
  args: { disabled: true, defaultValue: 'standard' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('radio', { name: 'Express' })).toBeDisabled();
  },
};

export const DisabledDark: Story = { ...Disabled, globals: { theme: 'dark' } };
