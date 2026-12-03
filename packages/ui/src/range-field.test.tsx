// @vitest-environment jsdom
import './test-setup.js';

import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it } from 'vitest';

import { RangeField } from './range-field.js';

function formatSats(value: number) {
  return `${value.toLocaleString('en-GB')} sats`;
}

function SpendingCap() {
  const [cap, setCap] = useState(2500);
  return (
    <RangeField
      label="Spending cap"
      hint="The agent refuses any invoice above this."
      min={100}
      max={10_000}
      step={100}
      value={cap}
      onChange={setCap}
      formatValue={formatSats}
    />
  );
}

it('shows the formatted value beside the label and reads it as the slider value', () => {
  render(<SpendingCap />);
  const slider = screen.getByRole('slider', { name: 'Spending cap' });

  expect(screen.getByRole('status')).toHaveTextContent('2,500 sats');
  expect(slider).toHaveAttribute('aria-valuetext', '2,500 sats');
  expect(slider).toHaveAccessibleDescription('The agent refuses any invoice above this.');
  expect(slider).toHaveAttribute('min', '100');
  expect(slider).toHaveAttribute('max', '10000');
  expect(slider).toHaveAttribute('step', '100');
});

it('reaches the slider from the keyboard and names it by its label', async () => {
  const user = userEvent.setup();
  render(<SpendingCap />);

  await user.tab();

  expect(screen.getByRole('slider', { name: 'Spending cap' })).toHaveFocus();
});

// Arrow keys move a range input in every browser, but neither jsdom nor user-event implements
// it. The change event below is what the browser fires after the thumb moves.
it('updates the output and the value text when the slider moves', () => {
  render(<SpendingCap />);
  const slider = screen.getByRole('slider', { name: 'Spending cap' });

  fireEvent.change(slider, { target: { value: '4200' } });

  expect(screen.getByRole('status')).toHaveTextContent('4,200 sats');
  expect(slider).toHaveAttribute('aria-valuetext', '4,200 sats');
});

it('keeps the output from announcing over the slider', () => {
  render(<SpendingCap />);

  expect(screen.getByRole('status')).toHaveAttribute('aria-live', 'off');
});
