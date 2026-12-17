// @vitest-environment jsdom
import './test-setup.js';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';

import { Switch, type SwitchProps } from './switch.js';
import { TestProvider } from './test-provider.js';

function ControlledSwitch(props: Partial<SwitchProps>) {
  const [isOn, setIsOn] = useState(false);
  return <Switch label="Dark mode" checked={isOn} onCheckedChange={setIsOn} {...props} />;
}

function renderSwitch(props: Partial<SwitchProps> = {}) {
  const user = userEvent.setup();
  render(
    <TestProvider>
      <form aria-label="Settings">
        <ControlledSwitch {...props} />
      </form>
    </TestProvider>
  );
  return { user, control: screen.getByRole('switch', { name: 'Dark mode' }) };
}

/** The sliding part. It has no role, so the test finds it by its component name. */
function thumbOf(control: HTMLElement): HTMLElement {
  const thumb = control.querySelector('[name="SwitchThumb"]');
  if (!(thumb instanceof HTMLElement)) {
    throw new Error('The switch has no thumb');
  }
  return thumb;
}

it('renders a button with the switch role, named by its label and off at first', () => {
  const { control } = renderSwitch();

  expect(control.tagName).toBe('BUTTON');
  expect(control).toHaveAttribute('aria-checked', 'false');
  expect(control).not.toBeChecked();
});

it('turns on and off when clicked', async () => {
  const { user, control } = renderSwitch();

  await user.click(control);
  expect(control).toBeChecked();

  await user.click(control);
  expect(control).not.toBeChecked();
});

it('toggles from the keyboard with space and enter', async () => {
  const { user, control } = renderSwitch();

  await user.tab();
  expect(control).toHaveFocus();
  await user.keyboard(' ');
  expect(control).toBeChecked();
  await user.keyboard('{Enter}');

  expect(control).not.toBeChecked();
});

it('does not submit the surrounding form', async () => {
  const { user, control } = renderSwitch();
  const onSubmit = vi.fn((event: SubmitEvent) => {
    event.preventDefault();
  });
  screen.getByRole('form', { name: 'Settings' }).addEventListener('submit', onSubmit);

  await user.click(control);

  expect(onSubmit).not.toHaveBeenCalled();
});

it('shows a disabled track with a dashed outline over a clear border, which Android can draw', () => {
  const { control } = renderSwitch({ disabled: true });

  const track = control.querySelector('[aria-hidden="true"]');
  expect(track).not.toBeNull();
  const style = getComputedStyle(track ?? control);
  expect(style.outlineStyle).toBe('dashed');
  expect(style.borderTopColor).toBe('rgba(0, 0, 0, 0)');
});

it('ignores clicks while disabled', async () => {
  const onCheckedChange = vi.fn();
  const { user, control } = renderSwitch({ disabled: true, onCheckedChange });

  await user.click(control);

  expect(control).toBeDisabled();
  expect(onCheckedChange).not.toHaveBeenCalled();
});

it('keeps its own state when the parent does not own it', async () => {
  const onCheckedChange = vi.fn();
  const user = userEvent.setup();
  render(
    <TestProvider>
      <Switch label="Dark mode" defaultChecked onCheckedChange={onCheckedChange} />
    </TestProvider>
  );

  await user.click(screen.getByRole('switch', { name: 'Dark mode' }));

  expect(screen.getByRole('switch', { name: 'Dark mode' })).not.toBeChecked();
  expect(onCheckedChange).toHaveBeenCalledWith(false);
});

it('is described by its hint', () => {
  const { control } = renderSwitch({ hint: 'Follows your system until you change it' });

  expect(control).toHaveAccessibleDescription('Follows your system until you change it');
});

it('slides the thumb with a transform transition only', () => {
  const { control } = renderSwitch();

  const { transition } = thumbOf(control).style;
  expect(transition).toContain('transform 160ms');
  expect(transition).not.toMatch(/color|background|left|all/);
});
