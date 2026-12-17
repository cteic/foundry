// @vitest-environment jsdom
import './test-setup.js';

import { isInaccessible, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { MonoValue, type MonoValueProps } from './mono-value.js';
import { TestProvider } from './test-provider.js';

const ADDRESS = '0x71c7656ec7ab88b098defb751b7401b5f6d8976f';

function renderValue(props: Partial<MonoValueProps> = {}) {
  render(
    <TestProvider>
      <MonoValue value={ADDRESS} {...props} />
    </TestProvider>
  );
}

it('shows a long value shortened in the middle and keeps the full value in a tooltip', () => {
  renderValue();

  expect(screen.getByText('0x71c7…976f')).toBeVisible();
  expect(screen.getByTitle(ADDRESS)).toContainElement(screen.getByText('0x71c7…976f'));
});

it('gives a screen reader the full value and hides the shortened one from it', () => {
  renderValue();

  expect(screen.getByText('0x71c7…976f')).toHaveAttribute('aria-hidden', 'true');
  expect(screen.getByText(ADDRESS)).toBeInTheDocument();
  expect(isInaccessible(screen.getByText(ADDRESS))).toBe(false);
});

it('shows a short value in full, with no tooltip', () => {
  renderValue({ value: '0xabc' });

  expect(screen.getByText('0xabc')).toBeVisible();
  expect(screen.getByText('0xabc')).not.toHaveAttribute('title');
});

it('keeps as many characters as asked for', () => {
  renderValue({ head: 4, tail: 2 });

  expect(screen.getByText('0x71…6f')).toBeVisible();
});
