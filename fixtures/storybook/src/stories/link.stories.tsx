import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import { Link, Stack } from '@cteic/ui-tamagui';

const meta = {
  title: 'Components/Link',
  component: Link,
  args: { href: '#pricing', children: 'See pricing' },
} satisfies Meta<typeof Link>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    const link = canvas.getByRole('link', { name: 'See pricing' });
    await expect(link).toHaveAttribute('href', '#pricing');
  },
};

export const FocusFromKeyboard: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    await expect(canvas.getByRole('link', { name: 'See pricing' })).toHaveFocus();
  },
};

export const NewTab: Story = {
  args: {
    href: 'https://example.com',
    target: '_blank',
    rel: 'noreferrer',
    children: 'Read the docs',
  },
};

export const LongText: Story = {
  args: { children: 'Read how the fee is worked out before you confirm the transfer' },
  decorators: [
    (Story) => (
      <Stack maxWidth={200}>
        <Story />
      </Stack>
    ),
  ],
};

export const Dark: Story = { globals: { theme: 'dark' } };
