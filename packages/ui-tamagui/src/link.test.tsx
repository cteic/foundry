// @vitest-environment jsdom
import './test-setup.js';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import { defaultLightTheme } from '@cteic/tokens';

import { Link, type LinkProps } from './link.js';
import { PlatformProvider } from './platform.js';
import { TestProvider } from './test-provider.js';

function renderLink(props: Partial<LinkProps> = {}) {
  const user = userEvent.setup();
  render(
    <TestProvider>
      <Link href="/pricing" {...props}>
        See pricing
      </Link>
    </TestProvider>
  );
  return { user, link: screen.getByRole('link', { name: 'See pricing' }) };
}

function toRgb(hex: string): string {
  const channels = [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16));
  return `rgb(${channels.join(', ')})`;
}

it('renders an anchor named by its text that points at its destination', () => {
  const { link } = renderLink();

  expect(link.tagName).toBe('A');
  expect(link).toHaveAttribute('href', '/pricing');
});

it('takes keyboard focus in tab order', async () => {
  const { user, link } = renderLink();

  await user.tab();

  expect(link).toHaveFocus();
});

it('passes target and rel through to the anchor', () => {
  const { link } = renderLink({ href: 'https://example.com', target: '_blank', rel: 'noreferrer' });

  expect(link).toHaveAttribute('target', '_blank');
  expect(link).toHaveAttribute('rel', 'noreferrer');
});

it('shows the link colour and an underline, so it does not rely on colour alone', () => {
  const { link } = renderLink();

  const style = getComputedStyle(link);
  expect(style.color).toBe(toRgb(defaultLightTheme.colors.link));
  expect(style.textDecorationLine).toBe('underline');
});

it('runs onPress when clicked', async () => {
  const onPress = vi.fn();
  const { user, link } = renderLink({ onPress });
  link.addEventListener('click', (event) => {
    event.preventDefault();
  });

  await user.click(link);

  expect(onPress).toHaveBeenCalledOnce();
});

it('leaves the browser to follow the anchor on the web, and never calls the provider', async () => {
  const user = userEvent.setup();
  const openLink = vi.fn();
  render(
    <TestProvider>
      <PlatformProvider openLink={openLink}>
        <Link href="#pricing">See pricing</Link>
      </PlatformProvider>
    </TestProvider>
  );

  await user.click(screen.getByRole('link', { name: 'See pricing' }));

  expect(openLink).not.toHaveBeenCalled();
});
