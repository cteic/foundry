import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text } from '@tamagui/core';
import { expect } from 'storybook/test';

import { Badge, Card, Stack } from '@cteic/ui-tamagui';

interface BodyProps {
  children: string;
}

function Body({ children }: BodyProps) {
  return (
    <Text fontFamily="body" fontSize="md" color="text">
      {children}
    </Text>
  );
}

const meta = {
  title: 'Components/Card',
  component: Card,
  args: {
    title: 'Account',
    children: <Body>Balance and recent activity for this account.</Body>,
  },
  argTypes: { headingLevel: { control: 'inline-radio', options: [2, 3, 4, 5, 6] } },
} satisfies Meta<typeof Card>;

export default meta;

type Story = StoryObj<typeof meta>;

export const WithTitle: Story = {
  play: async ({ canvas }) => {
    const region = canvas.getByRole('region', { name: 'Account' });
    await expect(region).toBeInTheDocument();
    await expect(canvas.getByRole('heading', { level: 2, name: 'Account' })).toBeInTheDocument();
  },
};

export const WithoutTitle: Story = {
  args: { title: undefined },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole('region')).not.toBeInTheDocument();
  },
};

export const HeadingLevelThree: Story = {
  args: { headingLevel: 3, title: 'Settings' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('heading', { level: 3, name: 'Settings' })).toBeInTheDocument();
  },
};

export const LongContent: Story = {
  args: {
    title: 'A card title long enough to wrap onto a second line in a narrow column',
    children: (
      <Stack gap="sm">
        <Badge tone="info">Draft</Badge>
        <Body>
          This paragraph is long on purpose. It checks that text inside a card wraps inside the
          border and padding, and that nothing spills out sideways when the column is narrow.
        </Body>
      </Stack>
    ),
  },
  decorators: [
    (Story) => (
      <Stack maxWidth={320}>
        <Story />
      </Stack>
    ),
  ],
};

export const Dark: Story = { ...LongContent, globals: { theme: 'dark' } };
