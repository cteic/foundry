// @vitest-environment jsdom
import './test-setup.js';

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it } from 'vitest';

import { TabBar, TabBarItem } from './tab-bar.js';

function LinkBar() {
  return (
    <TabBar aria-label="Main">
      <TabBarItem href="/" label="Home" icon={<svg data-testid="home-icon" />} isActive />
      <TabBarItem href="/activity" label="Activity" icon={<svg />} />
      <TabBarItem href="/settings" label="Settings" />
    </TabBar>
  );
}

const views = ['Home', 'Activity'] as const;

function ButtonBar() {
  const [view, setView] = useState<string>('Home');

  return (
    <>
      <p>{`Showing ${view}`}</p>
      <TabBar aria-label="Views">
        {views.map((name) => (
          <TabBarItem
            key={name}
            label={name}
            isActive={view === name}
            onClick={() => {
              setView(name);
            }}
          />
        ))}
      </TabBar>
    </>
  );
}

it('is a named navigation landmark that lists its destinations', () => {
  render(<LinkBar />);

  const nav = screen.getByRole('navigation', { name: 'Main' });
  expect(within(nav).getByRole('list')).toBeVisible();
  expect(within(nav).getAllByRole('listitem')).toHaveLength(3);
});

it('renders an item with an href as a link to its destination', () => {
  render(<LinkBar />);

  expect(screen.getByRole('link', { name: 'Activity' })).toHaveAttribute('href', '/activity');
});

it('marks only the active item as the current page', () => {
  render(<LinkBar />);

  expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
  expect(screen.getByRole('link', { name: 'Activity' })).not.toHaveAttribute('aria-current');
  expect(screen.getByRole('link', { name: 'Settings' })).not.toHaveAttribute('aria-current');
});

it('names an item by its label alone, and hides the icon from screen readers', () => {
  render(<LinkBar />);

  const icon = screen.getByTestId('home-icon');
  expect(screen.getByRole('link', { name: 'Home' })).toContainElement(icon);
  expect(icon.parentElement).toHaveAttribute('aria-hidden', 'true');
});

it('renders an item with no href as a button that does not submit a form', () => {
  render(<ButtonBar />);

  expect(screen.getByRole('button', { name: 'Activity' })).toHaveAttribute('type', 'button');
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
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

it('keeps the current page on an active item when forwarded props carry their own value', () => {
  const forwarded = { 'aria-current': undefined };
  render(
    <TabBar aria-label="Main">
      <TabBarItem href="/home" label="Home" isActive {...forwarded} />
    </TabBar>
  );
  expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
});
