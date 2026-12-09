import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text } from '@tamagui/core';
import { expect, fn } from 'storybook/test';

import { Tab, TabList, TabPanel, Tabs } from '@cteic/ui-tamagui';

interface PanelTextProps {
  children: string;
}

function PanelText({ children }: PanelTextProps) {
  return (
    <Text fontFamily="body" fontSize="md" color="text">
      {children}
    </Text>
  );
}

const meta = {
  title: 'Components/Tabs',
  component: Tabs,
  args: {
    defaultValue: 'profile',
    onValueChange: fn(),
    children: [
      <TabList key="list" label="Account sections">
        <Tab value="profile">Profile</Tab>
        <Tab value="billing">Billing</Tab>
        <Tab value="security">Security</Tab>
      </TabList>,
      <TabPanel key="profile" value="profile">
        <PanelText>Your name and email</PanelText>
      </TabPanel>,
      <TabPanel key="billing" value="billing">
        <PanelText>Your card and invoices</PanelText>
      </TabPanel>,
      <TabPanel key="security" value="security">
        <PanelText>Your password and devices</PanelText>
      </TabPanel>,
    ],
  },
} satisfies Meta<typeof Tabs>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByRole('tab', { name: 'Profile' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    await userEvent.click(canvas.getByRole('tab', { name: 'Billing' }));
    await expect(args.onValueChange).toHaveBeenLastCalledWith('billing');
    await expect(canvas.getByRole('tabpanel', { name: 'Billing' })).toHaveTextContent(
      'Your card and invoices'
    );
  },
};

export const Keyboard: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('tab', { name: 'Profile' }));
    await userEvent.keyboard('{ArrowRight}');
    await expect(canvas.getByRole('tab', { name: 'Billing' })).toHaveFocus();
    await userEvent.keyboard('{End}');
    await expect(canvas.getByRole('tab', { name: 'Security' })).toHaveFocus();
  },
};

export const Dark: Story = { globals: { theme: 'dark' } };

/** Panels holding plain strings, as an app would pass them. Their text takes the theme's colour. */
export const PlainTextDark: Story = {
  args: {
    children: [
      <TabList key="list" label="Account sections">
        <Tab value="profile">Profile</Tab>
        <Tab value="billing">Billing</Tab>
      </TabList>,
      <TabPanel key="profile" value="profile">
        Your name and email
      </TabPanel>,
      <TabPanel key="billing" value="billing">
        Your card and invoices
      </TabPanel>,
    ],
  },
  globals: { theme: 'dark' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('tabpanel', { name: 'Profile' })).toHaveTextContent(
      'Your name and email'
    );
  },
};
