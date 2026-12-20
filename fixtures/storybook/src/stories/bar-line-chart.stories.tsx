import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent } from 'storybook/test';

import { BarLineChart } from '@cteic/charts/react';

import {
  deploys,
  DEPLOYS_FROM,
  DEPLOYS_TO,
  deploysWithoutHistory,
  quietFortnight,
} from './chart-data';
import { ChartFrame } from './chart-frame';

const meta = {
  title: 'Charts/BarLineChart',
  component: BarLineChart,
  args: {
    data: deploys,
    from: DEPLOYS_FROM,
    to: DEPLOYS_TO,
    ariaLabel: 'Deploys a day',
    barLabel: 'Deploys',
    target: { value: 5, label: 'Goal: 5 a day' },
    onSelect: fn(),
  },
  decorators: [
    (Story) => (
      <ChartFrame>
        <Story />
      </ChartFrame>
    ),
  ],
} satisfies Meta<typeof BarLineChart>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole('group', { name: 'Deploys a day' })).toBeInTheDocument();
    // One bar for each of the 42 days.
    await expect(canvas.getAllByRole('button')).toHaveLength(42);
    await expect(canvas.getByText(/^Total 230\. Peak 14 on /)).toBeVisible();
    // Six earlier days give every drawn day a full window, so no part of the line is dotted.
    const partial = canvasElement.querySelector('[data-line="partial"]');
    await expect(partial?.getAttribute('d') ?? '').toBe('');
  },
};

export const ChooseWithTheKeyboard: Story = {
  play: async ({ canvasElement, args }) => {
    await userEvent.tab();
    await expect(document.activeElement).toHaveAttribute('data-bar', '2025-03-03');
    await userEvent.keyboard('{ArrowRight}{ArrowRight}');
    await expect(document.activeElement).toHaveAttribute('data-bar', '2025-03-05');
    await userEvent.keyboard('{ArrowLeft}');
    await expect(document.activeElement).toHaveAttribute('data-bar', '2025-03-04');
    await userEvent.keyboard('{Enter}');
    await expect(args.onSelect).toHaveBeenLastCalledWith({
      start: '2025-03-04',
      end: '2025-03-04',
      count: 6,
    });
    await expect(document.activeElement).toHaveAttribute('aria-pressed', 'true');
    // The chart is one stop in the Tab order, however many bars it has.
    await expect(canvasElement.querySelectorAll('[role="button"][tabindex="0"]')).toHaveLength(1);
  },
};

export const ChooseWithThePointer: Story = {
  play: async ({ canvas, canvasElement, args }) => {
    const bar = canvasElement.querySelector('[data-bar="2025-04-04"]');
    if (bar === null) {
      throw new Error('The bar for 4 April is missing.');
    }
    await userEvent.hover(bar);
    await expect(canvas.getByText(/^Apr 4: 14\./)).toBeVisible();
    await userEvent.click(bar);
    await expect(args.onSelect).toHaveBeenLastCalledWith({
      start: '2025-04-04',
      end: '2025-04-04',
      count: 14,
    });
  },
};

export const ByWeek: Story = {
  args: { bucket: 'week' },
  play: async ({ canvas, args }) => {
    const bars = canvas.getAllByRole('button');
    await expect(bars).toHaveLength(6);
    const first = bars[0];
    if (first === undefined) {
      throw new Error('The first week is missing.');
    }
    await userEvent.click(first);
    await expect(args.onSelect).toHaveBeenLastCalledWith({
      start: '2025-03-03',
      end: '2025-03-09',
      count: 31,
    });
  },
};

export const ByMonth: Story = {
  args: { bucket: 'month' },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole('button')).toHaveLength(2);
  },
};

export const PartialWindow: Story = {
  args: { data: deploysWithoutHistory },
  play: async ({ canvasElement }) => {
    // With no earlier days the first six means cover fewer than seven days, so that stretch is dotted.
    const partial = canvasElement.querySelector('[data-line="partial"]');
    await expect(partial?.getAttribute('d') ?? '').not.toBe('');
  },
};

export const VisibleTable: Story = {
  args: { bucket: 'week', table: 'visible' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('table')).toBeVisible();
    await expect(canvas.getAllByRole('row')).toHaveLength(7);
  },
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

export const AllZero: Story = {
  args: { data: quietFortnight, to: '2025-03-16' },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/^Total 0\. No peak\./)).toBeVisible();
  },
};

export const Empty: Story = {
  // No range: a range with no counts would draw a zero for each of its days.
  render: ({ ariaLabel }) => <BarLineChart data={[]} ariaLabel={ariaLabel} />,
  play: async ({ canvas }) => {
    await expect(canvas.getByText('There are no days to show.')).toHaveAttribute('role', 'status');
  },
};

export const Loading: Story = {
  args: { status: 'loading' },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Loading counts.')).toHaveAttribute('role', 'status');
  },
};

export const Failed: Story = {
  args: { status: 'error' },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('The counts could not be loaded.')).toHaveAttribute(
      'role',
      'alert'
    );
  },
};

export const Dark: Story = { globals: { theme: 'dark' } };
