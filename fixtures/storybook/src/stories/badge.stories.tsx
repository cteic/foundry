import type { Meta, StoryObj } from '@storybook/react-vite';

import { Badge, Stack } from '@cteic/ui-tamagui';

const meta = {
  title: 'Components/Badge',
  component: Badge,
  args: { children: 'Pending' },
  argTypes: {
    tone: {
      control: 'inline-radio',
      options: ['neutral', 'success', 'warning', 'danger', 'info', 'accent'],
    },
  },
} satisfies Meta<typeof Badge>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Neutral: Story = { args: { tone: 'neutral' } };

export const Success: Story = { args: { tone: 'success', children: 'Confirmed' } };

export const Warning: Story = { args: { tone: 'warning', children: 'Delayed' } };

export const Danger: Story = { args: { tone: 'danger', children: 'Failed' } };

export const Info: Story = { args: { tone: 'info', children: 'New' } };

export const Accent: Story = { args: { tone: 'accent', children: 'Beta' } };

export const LongText: Story = {
  args: { children: 'Waiting for twelve block confirmations before the funds are released' },
  decorators: [
    (Story) => (
      <Stack maxWidth={200}>
        <Story />
      </Stack>
    ),
  ],
};

export const AllTones: Story = {
  render: () => (
    <Stack direction="horizontal" gap="sm" shouldWrap>
      <Badge tone="neutral">Pending</Badge>
      <Badge tone="success">Confirmed</Badge>
      <Badge tone="warning">Delayed</Badge>
      <Badge tone="danger">Failed</Badge>
      <Badge tone="info">New</Badge>
      <Badge tone="accent">Beta</Badge>
    </Stack>
  ),
};

export const AllTonesDark: Story = { ...AllTones, globals: { theme: 'dark' } };
