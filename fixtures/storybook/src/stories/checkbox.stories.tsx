import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';

import { Checkbox } from '@cteic/ui-tamagui';

const meta = {
  title: 'Components/Checkbox',
  component: Checkbox,
  args: { label: 'Email me updates', onCheckedChange: fn() },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 360 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Checkbox>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const checkbox = canvas.getByRole('checkbox', { name: 'Email me updates' });
    await expect(checkbox).not.toBeChecked();
    await userEvent.click(checkbox);
    await expect(checkbox).toBeChecked();
    await expect(args.onCheckedChange).toHaveBeenLastCalledWith(true);
  },
};

export const Checked: Story = {
  args: { defaultChecked: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('checkbox', { name: 'Email me updates' })).toBeChecked();
  },
};

export const WithHint: Story = {
  args: { hint: 'About once a month' },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('checkbox', { name: 'Email me updates' })
    ).toHaveAccessibleDescription('About once a month');
  },
};

export const RequiredWithError: Story = {
  args: { label: 'I accept the terms', required: true, error: 'Tick the box to continue' },
  play: async ({ canvas }) => {
    const checkbox = canvas.getByRole('checkbox', { name: /I accept the terms/ });
    await expect(checkbox).toBeRequired();
    await expect(checkbox).toBeInvalid();
    await expect(canvas.getByRole('alert')).toHaveTextContent('Tick the box to continue');
  },
};

export const Disabled: Story = {
  args: { disabled: true, defaultChecked: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('checkbox', { name: 'Email me updates' })).toBeDisabled();
  },
};

export const DisabledDark: Story = { ...Disabled, globals: { theme: 'dark' } };
