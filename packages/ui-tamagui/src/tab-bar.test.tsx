// @vitest-environment jsdom
import './test-setup.js';

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it } from 'vitest';

import { defaultLightTheme } from '@cteic/tokens';

import { TabBar, TabBarItem } from './tab-bar.js';
import { TestProvider } from './test-provider.js';

function LinkBar() {
  return (
    <TestProvider>
      <TabBar aria-label="Main">
        <TabBarItem href="/" label="Home" icon={<svg data-testid="home-icon" />} isActive />
        <TabBarItem href="/activity" label="Activity" icon={<svg />} />
        <TabBarItem href="/settings" label="Settings" />
      </TabBar>
    </TestProvider>
  );
}

const views = ['Home', 'Activity'] as const;

function ButtonBar() {
  const [view, setView] = useState<string>('Home');

  return (
    <TestProvider>
      <p>{`Showing ${view}`}</p>
      <form aria-label="Filters">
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
      </form>
    </TestProvider>
  );
}

function toRgb(hex: string): string {
  const channels = [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16));
  return `rgb(${channels.join(', ')})`;
}

it('is a named navigation landmark that lists its destinations', () => {
  render(<LinkBar />);

  const nav = screen.getByRole('navigation', { name: 'Main' });
  expect(within(nav).getByRole('list')).toBeVisible();
  expect(within(nav).getAllByRole('listitem')).toHaveLength(3);
});

it('renders an item with an href as an anchor to its destination', () => {
  render(<LinkBar />);

  const link = screen.getByRole('link', { name: 'Activity' });
  expect(link.tagName).toBe('A');
  expect(link).toHaveAttribute('href', '/activity');
});

it('marks only the active item as the current page', () => {
  render(<LinkBar />);

  expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
  expect(screen.getByRole('link', { name: 'Activity' })).not.toHaveAttribute('aria-current');
  expect(screen.getByRole('link', { name: 'Settings' })).not.toHaveAttribute('aria-current');
});

it('shows the active label bold in the accent text colour, so it does not rely on colour alone', () => {
  render(<LinkBar />);

  const active = getComputedStyle(screen.getByText('Home'));
  expect(active.color).toBe(toRgb(defaultLightTheme.colors.accentText));
  expect(active.fontWeight).toBe('700');
  expect(getComputedStyle(screen.getByText('Activity')).color).toBe(
    toRgb(defaultLightTheme.colors.textMuted)
  );
});

it('gives the icon the colour of its label, so an icon in currentColor follows the state', () => {
  render(<LinkBar />);

  const wrapper = screen.getByTestId('home-icon').parentElement;
  expect(wrapper).not.toBeNull();
  expect(wrapper === null ? '' : getComputedStyle(wrapper).color).toBe(
    toRgb(defaultLightTheme.colors.accentText)
  );
});

it('names an item by its label alone, and hides the icon from screen readers', () => {
  render(<LinkBar />);

  const icon = screen.getByTestId('home-icon');
  expect(screen.getByRole('link', { name: 'Home' })).toContainElement(icon);
  expect(icon.parentElement).toHaveAttribute('aria-hidden', 'true');
});

it('renders an item with no href as a button that does not submit a form', async () => {
  const user = userEvent.setup();
  render(<ButtonBar />);
  let submits = 0;
  screen.getByRole('form', { name: 'Filters' }).addEventListener('submit', (event) => {
    event.preventDefault();
    submits += 1;
  });

  await user.click(screen.getByRole('button', { name: 'Activity' }));

  expect(screen.getByRole('button', { name: 'Activity' }).tagName).toBe('BUTTON');
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
  expect(submits).toBe(0);
});

it('moves the current page when a button item is chosen with the keyboard', async () => {
  const user = userEvent.setup();
  render(<ButtonBar />);

  await user.tab();
  await user.tab();
  await user.keyboard('{Enter}');

  expect(screen.getByText('Showing Activity')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Activity' })).toHaveAttribute('aria-current', 'page');
  expect(screen.getByRole('button', { name: 'Home' })).not.toHaveAttribute('aria-current');
});
