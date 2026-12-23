// @vitest-environment jsdom
import './test-setup.js';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it } from 'vitest';

import { defaultLightTheme } from '@cteic/tokens';

import { Link, type LinkProps } from './link.js';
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

function PressCounter() {
  const [presses, setPresses] = useState(0);
  return (
    <TestProvider>
      <Link
        href="#pricing"
        onPress={() => {
          setPresses((count) => count + 1);
        }}
      >
        See pricing
      </Link>
      <output aria-label="Presses">{String(presses)}</output>
    </TestProvider>
  );
}

it('runs onPress when clicked', async () => {
  const user = userEvent.setup();
  render(<PressCounter />);

  await user.click(screen.getByRole('link', { name: 'See pricing' }));

  expect(screen.getByLabelText('Presses')).toHaveTextContent('1');
});
