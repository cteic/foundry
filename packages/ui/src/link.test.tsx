// @vitest-environment jsdom
import './test-setup.js';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';

import { Link } from './link.js';

it('renders a link named by its text that points at its destination', () => {
  render(<Link href="/pricing">See pricing</Link>);

  expect(screen.getByRole('link', { name: 'See pricing' })).toHaveAttribute('href', '/pricing');
});

it('takes keyboard focus in tab order', async () => {
  const user = userEvent.setup();
  render(<Link href="/pricing">See pricing</Link>);

  await user.tab();

  expect(screen.getByRole('link', { name: 'See pricing' })).toHaveFocus();
});

it('passes native anchor attributes and its own class through', () => {
  render(
    <Link href="https://example.com" target="_blank" rel="noreferrer" className="docs-link">
      Docs
    </Link>
  );

  const link = screen.getByRole('link', { name: 'Docs' });
  expect(link).toHaveAttribute('target', '_blank');
  expect(link).toHaveAttribute('rel', 'noreferrer');
  expect(link).toHaveClass('cteic-link', 'docs-link');
});
