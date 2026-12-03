import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import { Badge, Stack, StackItem } from '@cteic/ui-tamagui';

const meta = {
  title: 'Components/Stack',
  component: Stack,
  args: {
    children: [
      <Badge key="one">One</Badge>,
      <Badge key="two" tone="info">
        Two
      </Badge>,
      <Badge key="three" tone="success">
        Three
      </Badge>,
    ],
  },
  argTypes: {
    direction: { control: 'inline-radio', options: ['vertical', 'horizontal'] },
    gap: { control: 'inline-radio', options: ['none', 'xs', 'sm', 'md', 'lg', 'xl'] },
    align: { control: 'inline-radio', options: ['start', 'center', 'end', 'stretch', 'baseline'] },
  },
} satisfies Meta<typeof Stack>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Vertical: Story = { args: { direction: 'vertical' } };

export const Horizontal: Story = { args: { direction: 'horizontal', gap: 'sm' } };

export const GapNone: Story = { args: { direction: 'horizontal', gap: 'none' } };

export const GapExtraLarge: Story = { args: { direction: 'horizontal', gap: 'xl' } };

export const AlignCenter: Story = { args: { align: 'center' } };

export const AlignEnd: Story = { args: { align: 'end' } };

export const Wrapping: Story = {
  args: {
    direction: 'horizontal',
    gap: 'sm',
    shouldWrap: true,
    maxWidth: 220,
    children: ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot', 'Golf'].map((word) => (
      <Badge key={word}>{word}</Badge>
    )),
  },
};

export const AsList: Story = {
  args: {
    as: 'ul',
    gap: 'xs',
    children: ['First item', 'Second item', 'Third item'].map((text) => (
      <StackItem key={text}>
        <Badge>{text}</Badge>
      </StackItem>
    )),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('list')).toBeInTheDocument();
    await expect(canvas.getAllByRole('listitem')).toHaveLength(3);
  },
};

export const AsNavigation: Story = {
  args: { as: 'nav', 'aria-label': 'Sections' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('navigation', { name: 'Sections' })).toBeInTheDocument();
  },
};
