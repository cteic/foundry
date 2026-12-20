import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent } from 'storybook/test';

import { SankeyChart } from '@cteic/charts/react';

import { dense, energy, longLabels, singleFlow } from './chart-data';
import { ChartFrame } from './chart-frame';

const GAS_TO_HEAT = 'Gas to Heat: 20 of 45 (44.4%)';

const meta = {
  title: 'Charts/SankeyChart',
  component: SankeyChart,
  args: {
    ...energy,
    ariaLabel: 'Energy from source to use, in terawatt hours',
    onSelect: fn(),
  },
  decorators: [
    (Story) => (
      <ChartFrame>
        <Story />
      </ChartFrame>
    ),
  ],
} satisfies Meta<typeof SankeyChart>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('group', { name: 'Energy from source to use, in terawatt hours' })
    ).toBeInTheDocument();
    // Eight nodes and nine ribbons, each a button.
    await expect(canvas.getAllByRole('button')).toHaveLength(17);
    await expect(canvas.getByRole('table', { hidden: true })).toBeInTheDocument();
  },
};

export const ChooseWithThePointer: Story = {
  play: async ({ canvas, args }) => {
    const ribbon = canvas.getByRole('button', { name: GAS_TO_HEAT });
    await userEvent.hover(ribbon);
    await expect(canvas.getByText(GAS_TO_HEAT)).toBeVisible();
    await userEvent.click(ribbon);
    await expect(ribbon).toHaveAttribute('aria-pressed', 'true');
    await expect(args.onSelect).toHaveBeenLastCalledWith(
      expect.objectContaining({ mark: { kind: 'link', id: 'gas->heat' } })
    );
    await userEvent.click(ribbon);
    await expect(ribbon).toHaveAttribute('aria-pressed', 'false');
    await expect(args.onSelect).toHaveBeenLastCalledWith(null);
  },
};

export const ChooseWithTheKeyboard: Story = {
  play: async ({ canvas, args }) => {
    await userEvent.tab();
    const focused = document.activeElement;
    await expect(focused).toHaveAttribute('role', 'button');
    const name = focused?.getAttribute('aria-label') ?? '';
    await expect(canvas.getByText(name)).toBeVisible();
    await userEvent.keyboard('{Enter}');
    await expect(focused).toHaveAttribute('aria-pressed', 'true');
    await expect(args.onSelect).toHaveBeenCalledTimes(1);
  },
};

export const VisibleTable: Story = {
  args: { table: 'visible' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('table')).toBeVisible();
    // A header row and one row for each of the nine ribbons.
    await expect(canvas.getAllByRole('row')).toHaveLength(10);
  },
};

export const LongLabels: Story = {
  args: { ...longLabels, ariaLabel: 'Visitors through the checkout' },
  play: async ({ canvasElement }) => {
    // A long label is cut. Its count is still printed in full.
    await expect(canvasElement.textContent).toContain('30,125');
    await expect(canvasElement.textContent).toContain('…');
  },
};

export const LongLabelsDark: Story = {
  args: { ...longLabels, ariaLabel: 'Visitors through the checkout' },
  globals: { theme: 'dark' },
};

export const Dense: Story = {
  args: { ...dense, ariaLabel: 'Parcels from region to depot to route', height: 520 },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole('button')).toHaveLength(18 + 56);
  },
};

export const SingleFlow: Story = {
  args: { ...singleFlow, ariaLabel: 'Parcels received and shipped', height: 200 },
};

export const Narrow: Story = {
  decorators: [
    (Story) => (
      <ChartFrame maxWidth={340}>
        <Story />
      </ChartFrame>
    ),
  ],
};

export const Empty: Story = {
  args: { links: [] },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('There are no flows to show.')).toHaveAttribute('role', 'status');
  },
};

export const Loading: Story = {
  args: { status: 'loading' },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Loading flows.')).toHaveAttribute('role', 'status');
  },
};

export const Failed: Story = {
  args: { status: 'error' },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('The flows could not be loaded.')).toHaveAttribute(
      'role',
      'alert'
    );
  },
};

export const Dark: Story = { globals: { theme: 'dark' } };
