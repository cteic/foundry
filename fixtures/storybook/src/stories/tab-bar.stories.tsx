import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect } from 'storybook/test';

import { Stack, TabBar, TabBarItem } from '@cteic/ui-tamagui';

function Dot() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" focusable="false">
      <circle cx="10" cy="10" r="7" fill="currentColor" />
    </svg>
  );
}

const meta = {
  title: 'Components/TabBar',
  component: TabBar,
  args: {
    'aria-label': 'Main',
    children: [
      <TabBarItem key="home" href="#home" label="Home" icon={<Dot />} isActive />,
      <TabBarItem key="activity" href="#activity" label="Activity" icon={<Dot />} />,
      <TabBarItem key="settings" href="#settings" label="Settings" icon={<Dot />} />,
    ],
  },
  decorators: [
    (Story) => (
      <Stack maxWidth={360}>
        <Story />
      </Stack>
    ),
  ],
} satisfies Meta<typeof TabBar>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Links: Story = {
  play: async ({ canvas }) => {
    const nav = canvas.getByRole('navigation', { name: 'Main' });
    await expect(nav).toBeInTheDocument();
    await expect(canvas.getByRole('link', { name: 'Home' })).toHaveAttribute(
      'aria-current',
      'page'
    );
    await expect(canvas.getByRole('link', { name: 'Activity' })).not.toHaveAttribute(
      'aria-current'
    );
  },
};

export const LinksDark: Story = { globals: { theme: 'dark' } };

const views = ['Home', 'Activity', 'Settings'] as const;

function ButtonBar() {
  const [view, setView] = useState<string>('Home');
  return (
    <TabBar aria-label="Views">
      {views.map((name) => (
        <TabBarItem
          key={name}
          label={name}
          isActive={view === name}
          onPress={() => {
            setView(name);
          }}
        />
      ))}
    </TabBar>
  );
}

export const Buttons: Story = {
  render: () => <ButtonBar />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Activity' }));
    await expect(canvas.getByRole('button', { name: 'Activity' })).toHaveAttribute(
      'aria-current',
      'page'
    );
    await expect(canvas.getByRole('button', { name: 'Home' })).not.toHaveAttribute('aria-current');
  },
};

export const FiveLongLabels: Story = {
  args: {
    children: [
      <TabBarItem key="1" href="#1" label="Home" isActive />,
      <TabBarItem key="2" href="#2" label="Recent activity" />,
      <TabBarItem key="3" href="#3" label="Transfers" />,
      <TabBarItem key="4" href="#4" label="Notifications" />,
      <TabBarItem key="5" href="#5" label="Settings" />,
    ],
  },
  play: async ({ canvas }) => {
    const links = canvas.getAllByRole('link');
    const widths = links.map((link) => Math.round(link.getBoundingClientRect().width));
    await expect(new Set(widths).size).toBe(1);
    await expect(getComputedStyle(links[0] ?? document.body).textDecorationLine).toBe('none');
  },
};
