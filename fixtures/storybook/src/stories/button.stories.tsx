import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';

import { Button, Stack } from '@cteic/ui-tamagui';

const meta = {
  title: 'Components/Button',
  component: Button,
  args: { children: 'Save changes', onPress: fn() },
  argTypes: {
    variant: {
      control: 'inline-radio',
      options: ['primary', 'secondary', 'ghost', 'quiet', 'danger'],
    },
    size: { control: 'inline-radio', options: ['sm', 'md'] },
  },
} satisfies Meta<typeof Button>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Primary: Story = {
  args: { variant: 'primary' },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Save changes' }));
    await expect(args.onPress).toHaveBeenCalledOnce();
  },
};

export const Secondary: Story = { args: { variant: 'secondary' } };

export const Ghost: Story = { args: { variant: 'ghost' } };

export const Quiet: Story = { args: { variant: 'quiet', children: 'Skip for now' } };

export const Danger: Story = { args: { variant: 'danger', children: 'Delete account' } };

export const Small: Story = { args: { size: 'sm' } };

export const PressFromKeyboard: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.tab();
    await expect(canvas.getByRole('button', { name: 'Save changes' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(args.onPress).toHaveBeenCalledOnce();
  },
};

export const Disabled: Story = {
  args: { disabled: true },
  play: async ({ canvas }) => {
    const button = canvas.getByRole('button', { name: 'Save changes' });
    await expect(button).toBeDisabled();
    await expect(button).toHaveAttribute('aria-disabled', 'true');
  },
};

export const LongLabel: Story = {
  args: { children: 'Confirm the transfer of every selected asset to the new wallet address' },
  decorators: [
    (Story) => (
      <Stack maxWidth={240}>
        <Story />
      </Stack>
    ),
  ],
};

export const AllVariants: Story = {
  render: (args) => (
    <Stack gap="lg">
      {(['md', 'sm'] as const).map((size) => (
        <Stack key={size} direction="horizontal" gap="sm" shouldWrap>
          <Button {...args} size={size} variant="primary">{`Primary ${size}`}</Button>
          <Button {...args} size={size} variant="secondary">{`Secondary ${size}`}</Button>
          <Button {...args} size={size} variant="ghost">{`Ghost ${size}`}</Button>
          <Button {...args} size={size} variant="quiet">{`Quiet ${size}`}</Button>
          <Button {...args} size={size} variant="danger">{`Danger ${size}`}</Button>
          <Button {...args} size={size} disabled>{`Disabled ${size}`}</Button>
        </Stack>
      ))}
    </Stack>
  ),
};

export const AllVariantsDark: Story = { ...AllVariants, globals: { theme: 'dark' } };
