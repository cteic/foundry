// @vitest-environment jsdom
import './test-setup.js';

import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { Heading } from './heading.js';

it('renders at its level in the outline, whatever its visual size', () => {
  render(
    <>
      <Heading level={1} size="label">
        Wallet
      </Heading>
      <Heading level={3} size="display">
        12,000 sats
      </Heading>
    </>
  );

  expect(screen.getByRole('heading', { level: 1, name: 'Wallet' })).toBeVisible();
  expect(screen.getByRole('heading', { level: 3, name: '12,000 sats' })).toBeVisible();
});

it('takes focus from a script without joining the tab order when it is a focus target', () => {
  render(
    <>
      <button type="button">Back</button>
      <Heading level={1} isFocusTarget>
        Send
      </Heading>
    </>
  );
  const heading = screen.getByRole('heading', { name: 'Send' });

  heading.focus();

  expect(heading).toHaveFocus();
  expect(heading).toHaveAttribute('tabindex', '-1');
});

it('stays out of focus when it is not a focus target', () => {
  render(<Heading level={2}>Activity</Heading>);
  const heading = screen.getByRole('heading', { name: 'Activity' });

  heading.focus();

  expect(heading).not.toHaveFocus();
});
