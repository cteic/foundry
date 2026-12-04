import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';

import { Field } from '@cteic/ui-tamagui';

const meta = {
  title: 'Components/Field',
  component: Field,
  args: { label: 'Email', onChangeText: fn() },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 360 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Field>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole('textbox', { name: 'Email' }), 'a@b.ie');
    await expect(args.onChangeText).toHaveBeenLastCalledWith('a@b.ie');
  },
};

export const WithHint: Story = {
  args: { hint: 'We only use it for receipts' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('textbox', { name: 'Email' })).toHaveAccessibleDescription(
      'We only use it for receipts'
    );
  },
};

export const Required: Story = {
  args: { required: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('textbox', { name: 'Email (required)' })).toBeRequired();
  },
};

export const Invalid: Story = {
  args: { error: 'Enter an email address', defaultValue: 'not an email' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('textbox', { name: 'Email' })).toBeInvalid();
    await expect(canvas.getByRole('alert')).toHaveTextContent('Enter an email address');
  },
};

export const Disabled: Story = {
  args: { disabled: true, defaultValue: 'locked@example.com' },
  play: async ({ args, canvas, userEvent }) => {
    const input = canvas.getByRole('textbox', { name: 'Email' });
    await expect(input).toBeDisabled();
    await userEvent.type(input, 'a');
    await expect(args.onChangeText).not.toHaveBeenCalled();
  },
};

export const EveryState: Story = {
  args: {
    label: 'Email address for receipts, invoices and account notices',
    hint: 'A long hint that wraps onto more than one line in a narrow column, so it shows how the text flows under the label.',
    error: 'Enter an email address in the form name@example.com',
    required: true,
  },
};

export const EveryStateDark: Story = { ...EveryState, globals: { theme: 'dark' } };
