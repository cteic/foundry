// @vitest-environment jsdom
import './test-setup.js';

import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { MonoValue } from './mono-value.js';

const HASH = '0x71c7656ec7ab88b098defb751b7401b5f6d8976f';

it('shows a long value shortened in the middle and keeps the full value in a tooltip', () => {
  render(<MonoValue value={HASH} />);

  expect(screen.getByText('0x71c7…976f')).toBeVisible();
  expect(screen.getByTitle(HASH)).toBeInTheDocument();
});

it('gives assistive technology the full value instead of the shortened one', () => {
  render(<MonoValue value={HASH} aria-label="Transaction hash" />);

  expect(screen.getByText('0x71c7…976f')).toHaveAttribute('aria-hidden', 'true');
  expect(screen.getByText(HASH)).toBeInTheDocument();
});

it('shows a short value in full, with no tooltip', () => {
  render(<MonoValue value="ab12" />);

  expect(screen.getByText('ab12')).not.toHaveAttribute('title');
});

it('keeps as many characters as asked for', () => {
  render(<MonoValue value={HASH} head={10} tail={8} />);

  expect(screen.getByText('0x71c7656e…f6d8976f')).toBeVisible();
});
