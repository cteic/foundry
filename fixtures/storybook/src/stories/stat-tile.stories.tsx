import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import { Card, Stack, StatTile } from '@cteic/ui-tamagui';

const meta = {
  title: 'Components/StatTile',
  component: StatTile,
  args: { label: 'Balance', value: '1,240.50' },
} satisfies Meta<typeof StatTile>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('term')).toHaveTextContent('Balance');
    await expect(canvas.getByRole('definition')).toHaveTextContent('1,240.50');
  },
};

export const WithHint: Story = {
  args: { hint: 'Updated 2 minutes ago' },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole('definition')).toHaveLength(2);
  },
};

export const LongFigure: Story = {
  args: { label: 'Total volume this quarter', value: '128,450,912.00', hint: 'All accounts' },
  decorators: [
    (Story) => (
      <Stack maxWidth={200}>
        <Story />
      </Stack>
    ),
  ],
};

export const InCards: Story = {
  render: () => (
    <Stack direction="horizontal" gap="md" shouldWrap>
      <Card>
        <StatTile label="Balance" value="1,240.50" hint="Updated 2 minutes ago" />
      </Card>
      <Card>
        <StatTile label="Uptime" value="99.9%" />
      </Card>
    </Stack>
  ),
};

export const InCardsDark: Story = { ...InCards, globals: { theme: 'dark' } };
