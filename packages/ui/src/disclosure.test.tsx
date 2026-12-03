// @vitest-environment jsdom
import './test-setup.js';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it } from 'vitest';

import { Button } from './button.js';
import { Disclosure } from './disclosure.js';

it('hides its panel until the summary is clicked', async () => {
  const user = userEvent.setup();
  render(<Disclosure summary="Technical details">Raw error: timeout</Disclosure>);
  expect(screen.getByText('Raw error: timeout')).not.toBeVisible();

  await user.click(screen.getByText('Technical details'));

  expect(screen.getByText('Raw error: timeout')).toBeVisible();
  expect(screen.getByRole('group')).toHaveAttribute('open');
});

it('starts open when asked and closes on a click', async () => {
  const user = userEvent.setup();
  render(
    <Disclosure summary="Raw JSON" isInitiallyOpen>
      {'{"ok":true}'}
    </Disclosure>
  );
  expect(screen.getByText('{"ok":true}')).toBeVisible();

  await user.click(screen.getByText('Raw JSON'));

  expect(screen.getByText('{"ok":true}')).not.toBeVisible();
});

function ControlledDetails() {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <Button
        onClick={() => {
          setIsOpen(true);
        }}
      >
        Expand all
      </Button>
      <p>{isOpen ? 'Panel open' : 'Panel closed'}</p>
      <Disclosure summary="Fees" isOpen={isOpen} onOpenChange={setIsOpen}>
        Network fee: 120 sats
      </Disclosure>
    </>
  );
}

it('opens from outside when controlled and reports a click on its summary', async () => {
  const user = userEvent.setup();
  render(<ControlledDetails />);

  await user.click(screen.getByRole('button', { name: 'Expand all' }));
  expect(screen.getByText('Network fee: 120 sats')).toBeVisible();

  await user.click(screen.getByText('Fees'));

  expect(screen.getByText('Network fee: 120 sats')).not.toBeVisible();
  expect(await screen.findByText('Panel closed')).toBeVisible();
});

// Enter and Space on a focused <summary> toggle it in every browser, but user-event only presses
// buttons, links and inputs, so jsdom cannot show it. This test covers the part jsdom can: the
// summary is a tab stop.
it('puts its summary in the tab order for keyboard users', async () => {
  const user = userEvent.setup();
  render(<Disclosure summary="Technical details">Raw error: timeout</Disclosure>);

  await user.tab();

  expect(screen.getByText('Technical details')).toHaveFocus();
});
