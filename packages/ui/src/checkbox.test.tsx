// @vitest-environment jsdom
import './test-setup.js';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { Checkbox, type CheckboxProps } from './checkbox.js';
import { TestProvider } from './test-provider.js';

function ControlledCheckbox(props: Partial<CheckboxProps>) {
  const [isChecked, setIsChecked] = useState(false);
  return (
    <Checkbox
      label="Email me updates"
      checked={isChecked}
      onCheckedChange={setIsChecked}
      {...props}
    />
  );
}

function renderCheckbox(props: Partial<CheckboxProps> = {}) {
  const user = userEvent.setup();
  render(
    <TestProvider>
      <ControlledCheckbox {...props} />
    </TestProvider>
  );
  return { user, checkbox: screen.getByRole('checkbox', { name: 'Email me updates' }) };
}

describe('Checkbox on the web', () => {
  it('renders a real checkbox input, named by its visible label', () => {
    const { checkbox } = renderCheckbox();

    expect(checkbox.tagName).toBe('INPUT');
    expect(checkbox).toHaveAttribute('type', 'checkbox');
    expect(checkbox).not.toBeChecked();
  });

  it('ticks when the person clicks the box or the label text', async () => {
    const { user, checkbox } = renderCheckbox();

    await user.click(checkbox);
    expect(checkbox).toBeChecked();

    await user.click(screen.getByText('Email me updates'));
    expect(checkbox).not.toBeChecked();
  });

  it('ticks from the keyboard with the space key', async () => {
    const { user, checkbox } = renderCheckbox();

    await user.tab();
    expect(checkbox).toHaveFocus();
    await user.keyboard(' ');

    expect(checkbox).toBeChecked();
  });

  it('reports each change to the parent', async () => {
    const onCheckedChange = vi.fn();
    const user = userEvent.setup();
    render(
      <TestProvider>
        <Checkbox label="Email me updates" onCheckedChange={onCheckedChange} />
      </TestProvider>
    );

    await user.click(screen.getByRole('checkbox', { name: 'Email me updates' }));
    await user.click(screen.getByRole('checkbox', { name: 'Email me updates' }));

    expect(onCheckedChange.mock.calls).toEqual([[true], [false]]);
  });

  it('shows a disabled box with a dashed outline over a clear border, which Android can draw', () => {
    const { checkbox } = renderCheckbox({ disabled: true });

    const style = getComputedStyle(checkbox);
    expect(style.outlineStyle).toBe('dashed');
    expect(style.borderTopColor).toBe('rgba(0, 0, 0, 0)');
  });

  it('ignores clicks while disabled', async () => {
    const onCheckedChange = vi.fn();
    const { user, checkbox } = renderCheckbox({ disabled: true, onCheckedChange });

    await user.click(checkbox);

    expect(checkbox).toBeDisabled();
    expect(checkbox).not.toBeChecked();
    expect(onCheckedChange).not.toHaveBeenCalled();
  });

  it('says required in words and marks the input required and invalid with its error', () => {
    const { checkbox } = renderCheckbox({
      required: true,
      hint: 'About once a month',
      error: 'Tick the box to continue',
    });

    expect(screen.getByText('(required)', { exact: false })).toBeVisible();
    expect(checkbox).toBeRequired();
    expect(checkbox).toBeInvalid();
    expect(checkbox).toHaveAccessibleDescription('About once a month Tick the box to continue');
    expect(screen.getByRole('alert')).toHaveTextContent('Tick the box to continue');
  });

  it('takes the form field name and value', () => {
    const { checkbox } = renderCheckbox({ name: 'updates', value: 'yes' });

    expect(checkbox).toHaveAttribute('name', 'updates');
    expect(checkbox).toHaveAttribute('value', 'yes');
  });
});
