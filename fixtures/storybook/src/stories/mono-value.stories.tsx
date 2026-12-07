import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import { MonoValue, Stack } from '@cteic/ui-tamagui';

const HASH = '0x71c7656ec7ab88b098defb751b7401b5f6d8976f';

const meta = {
  title: 'Components/MonoValue',
  component: MonoValue,
  args: { value: HASH },
} satisfies Meta<typeof MonoValue>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Shortened: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText('0x71c7…976f')).toBeVisible();
    await expect(canvas.getByText(HASH)).toBeInTheDocument();
  },
};

export const CustomHeadAndTail: Story = { args: { head: 10, tail: 8 } };

export const ShortValue: Story = {
  args: { value: 'abc123' },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('abc123')).toBeVisible();
  },
};

export const InNarrowColumn: Story = {
  decorators: [
    (Story) => (
      <Stack maxWidth={120}>
        <Story />
      </Stack>
    ),
  ],
};

export const Dark: Story = { globals: { theme: 'dark' } };
