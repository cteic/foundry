// @vitest-environment jsdom
import './test-setup.js';

import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { MonoValue, type MonoValueProps } from './mono-value.js';
import { TestProvider } from './test-provider.js';

const ADDRESS = '0x71c7656ec7ab88b098defb751b7401b5f6d8976f';

function renderValue(props: Partial<MonoValueProps> = {}) {
  render(
    <TestProvider>
      <MonoValue value={ADDRESS} data-testid="value" {...props} />
    </TestProvider>
  );
  return screen.getByTestId('value');
}

it('shows a long value shortened in the middle and keeps the full value in a tooltip', () => {
  const element = renderValue();

  expect(screen.getByText('0x71c7…976f')).toBeVisible();
  expect(element).toHaveAttribute('title', ADDRESS);
});

it('gives a screen reader the full value and hides the shortened one from it', () => {
  renderValue();

  expect(screen.getByText('0x71c7…976f')).toHaveAttribute('aria-hidden', 'true');
  expect(screen.getByText(ADDRESS)).toBeInTheDocument();
});

it('shows a short value in full, with no tooltip', () => {
  const element = renderValue({ value: '0xabc' });

  expect(element).toHaveTextContent('0xabc');
  expect(element).not.toHaveAttribute('title');
});

it('keeps as many characters as asked for', () => {
  renderValue({ head: 4, tail: 2 });

  expect(screen.getByText('0x71…6f')).toBeVisible();
});
