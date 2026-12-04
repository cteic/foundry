// @vitest-environment jsdom
import './test-setup.js';

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { nextTabIndex, Tab, TabList, TabPanel, Tabs, type TabsProps } from './tabs.js';
import { TestProvider } from './test-provider.js';

interface AccountTabsProps extends Partial<Omit<TabsProps, 'children'>> {
  isBillingDisabled?: boolean;
}

function renderTabs({ isBillingDisabled = false, ...props }: AccountTabsProps = {}) {
  const user = userEvent.setup();
  render(
    <TestProvider>
      <Tabs defaultValue="profile" {...props}>
        <TabList label="Account sections">
          <Tab value="profile">Profile</Tab>
          <Tab value="billing" disabled={isBillingDisabled}>
            Billing
          </Tab>
          <Tab value="security">Security</Tab>
        </TabList>
        <TabPanel value="profile">Your name and email</TabPanel>
        <TabPanel value="billing">Your card and invoices</TabPanel>
        <TabPanel value="security">Your password and devices</TabPanel>
      </Tabs>
    </TestProvider>
  );
  return { user };
}

function tab(name: string): HTMLElement {
  return screen.getByRole('tab', { name });
}

describe('Tabs', () => {
  it('names the tab list and marks the chosen tab selected', () => {
    renderTabs();

    const list = screen.getByRole('tablist', { name: 'Account sections' });
    expect(within(list).getAllByRole('tab')).toHaveLength(3);
    expect(tab('Profile')).toHaveAttribute('aria-selected', 'true');
    expect(tab('Billing')).toHaveAttribute('aria-selected', 'false');
  });

  it('links each tab to its panel, and names the panel after the tab', () => {
    renderTabs();

    const panel = screen.getByRole('tabpanel', { name: 'Profile' });
    expect(tab('Profile')).toHaveAttribute('aria-controls', panel.id);
    expect(panel).toHaveTextContent('Your name and email');
  });

  it('puts plain panel text in themed text, so it is not default black in dark mode', () => {
    renderTabs();

    const panel = screen.getByRole('tabpanel', { name: 'Profile' });
    const text = screen.getByText('Your name and email');
    expect(text).not.toBe(panel);
    expect(panel).toContainElement(text);
  });

  it('shows only the chosen panel', () => {
    renderTabs();

    expect(screen.getByText('Your name and email')).toBeVisible();
    expect(screen.getByText('Your card and invoices')).not.toBeVisible();
    expect(screen.getAllByRole('tabpanel')).toHaveLength(1);
  });

  it('opens a panel when its tab is clicked', async () => {
    const onValueChange = vi.fn();
    const { user } = renderTabs({ onValueChange });

    await user.click(tab('Security'));

    expect(tab('Security')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel', { name: 'Security' })).toBeVisible();
    expect(onValueChange).toHaveBeenCalledWith('security');
  });

  it('puts only the chosen tab in the Tab order, then moves on to its panel', async () => {
    const { user } = renderTabs({ defaultValue: 'billing' });

    await user.tab();
    expect(tab('Billing')).toHaveFocus();
    await user.tab();

    expect(screen.getByRole('tabpanel', { name: 'Billing' })).toHaveFocus();
  });

  it('moves and chooses with the arrow keys, wrapping at the ends', async () => {
    const { user } = renderTabs();

    await user.tab();
    await user.keyboard('{ArrowRight}');
    expect(tab('Billing')).toHaveFocus();
    expect(tab('Billing')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel', { name: 'Billing' })).toBeVisible();

    await user.keyboard('{ArrowRight}{ArrowRight}');
    expect(tab('Profile')).toHaveFocus();

    await user.keyboard('{ArrowLeft}');
    expect(tab('Security')).toHaveFocus();
    expect(tab('Security')).toHaveAttribute('aria-selected', 'true');
  });

  it('jumps to the first and last tab with Home and End', async () => {
    const { user } = renderTabs();

    await user.tab();
    await user.keyboard('{End}');
    expect(tab('Security')).toHaveFocus();

    await user.keyboard('{Home}');
    expect(tab('Profile')).toHaveFocus();
    expect(tab('Profile')).toHaveAttribute('aria-selected', 'true');
  });

  it('skips a disabled tab and ignores clicks on it', async () => {
    const { user } = renderTabs({ isBillingDisabled: true });

    await user.click(tab('Billing'));
    expect(tab('Billing')).toBeDisabled();
    expect(tab('Billing')).toHaveAttribute('aria-selected', 'false');

    await user.click(tab('Profile'));
    await user.keyboard('{ArrowRight}');
    expect(tab('Security')).toHaveFocus();
  });

  it('keeps the parent value when the parent owns it', async () => {
    const onValueChange = vi.fn();
    const { user } = renderTabs({ value: 'profile', onValueChange });

    await user.click(tab('Billing'));

    expect(onValueChange).toHaveBeenCalledWith('billing');
    expect(tab('Profile')).toHaveAttribute('aria-selected', 'true');
  });

  it('does not submit a surrounding form', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn((event: SubmitEvent) => {
      event.preventDefault();
    });
    render(
      <TestProvider>
        <form aria-label="Account">
          <Tabs defaultValue="a">
            <TabList label="Sections">
              <Tab value="a">First</Tab>
              <Tab value="b">Second</Tab>
            </TabList>
          </Tabs>
        </form>
      </TestProvider>
    );
    screen.getByRole('form', { name: 'Account' }).addEventListener('submit', onSubmit);

    await user.click(screen.getByRole('tab', { name: 'Second' }));

    expect(onSubmit).not.toHaveBeenCalled();
  });
});

describe('nextTabIndex', () => {
  it.each([
    { key: 'ArrowRight', current: 0, expected: 1 },
    { key: 'ArrowRight', current: 2, expected: 0 },
    { key: 'ArrowLeft', current: 0, expected: 2 },
    { key: 'Home', current: 2, expected: 0 },
    { key: 'End', current: 0, expected: 2 },
    { key: 'Enter', current: 0, expected: undefined },
  ])('moves $key from $current to $expected of three', ({ key, current, expected }) => {
    expect(nextTabIndex(key, current, 3)).toBe(expected);
  });

  it('ignores every key when there are no tabs', () => {
    expect(nextTabIndex('ArrowRight', -1, 0)).toBeUndefined();
  });
});
