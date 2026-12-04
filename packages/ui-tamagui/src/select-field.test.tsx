// @vitest-environment jsdom
import './test-setup.js';

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState, type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { PlatformProvider, type PickOption } from './platform.js';
import { NativeSelectControl, SelectField, type SelectFieldProps } from './select-field.js';
import { TestProvider } from './test-provider.js';

const COUNTRIES = [
  { value: 'ie', label: 'Ireland' },
  { value: 'gb', label: 'United Kingdom' },
  { value: 'fr', label: 'France' },
];

function ControlledSelect(props: Partial<SelectFieldProps>) {
  const [value, setValue] = useState<string | undefined>(undefined);
  return (
    <SelectField
      label="Country"
      options={COUNTRIES}
      value={value}
      onValueChange={setValue}
      {...props}
    />
  );
}

function renderInTheme(children: ReactNode) {
  const user = userEvent.setup();
  render(<TestProvider>{children}</TestProvider>);
  return { user };
}

describe('SelectField on the web', () => {
  it('renders the browser select, named by its label', () => {
    renderInTheme(<ControlledSelect />);

    expect(screen.getByRole('combobox', { name: 'Country' }).tagName).toBe('SELECT');
  });

  it('shows the placeholder until a value is chosen, and the person cannot choose it back', () => {
    renderInTheme(<ControlledSelect placeholder="Choose a country" />);

    const placeholder = screen.getByRole('option', { name: 'Choose a country' });
    expect(placeholder).toBeDisabled();
    expect(screen.getByRole('combobox', { name: 'Country' })).toHaveValue('');
  });

  it('reports the value the person picks', async () => {
    const onValueChange = vi.fn();
    const { user } = renderInTheme(
      <SelectField label="Country" options={COUNTRIES} onValueChange={onValueChange} />
    );

    await user.selectOptions(screen.getByRole('combobox', { name: 'Country' }), 'France');

    expect(onValueChange).toHaveBeenCalledWith('fr');
  });

  it('keeps the chosen value when it is controlled', async () => {
    const { user } = renderInTheme(<ControlledSelect />);

    await user.selectOptions(screen.getByRole('combobox', { name: 'Country' }), 'Ireland');

    expect(screen.getByRole('combobox', { name: 'Country' })).toHaveValue('ie');
  });

  it('marks the select invalid and describes it with the hint, then the error', () => {
    renderInTheme(<ControlledSelect hint="Where you live" error="Choose a country" required />);

    const select = screen.getByRole('combobox', { name: 'Country (required)' });
    expect(select).toBeInvalid();
    expect(select).toBeRequired();
    expect(select).toHaveAccessibleDescription('Where you live Choose a country');
    expect(screen.getByRole('alert')).toHaveTextContent('Choose a country');
  });

  it('stops a form submitting while a required select shows its placeholder', () => {
    renderInTheme(<ControlledSelect required />);

    const select = screen.getByRole('combobox', { name: 'Country (required)' });
    expect(select).toHaveAttribute('required');
    expect(select).toBeInvalid();
  });

  it('takes the form field name', () => {
    renderInTheme(<ControlledSelect name="country" />);

    expect(screen.getByRole('combobox', { name: 'Country' })).toHaveAttribute('name', 'country');
  });

  it('does not open while disabled', () => {
    renderInTheme(<ControlledSelect disabled />);

    expect(screen.getByRole('combobox', { name: 'Country' })).toBeDisabled();
  });
});

const CONTROL = {
  id: 'country',
  invalid: false,
  disabled: false,
  'aria-label': 'Country',
  'aria-required': false,
  'aria-invalid': false,
  'aria-describedby': undefined,
};

interface NativeHarnessProps {
  initial?: string | undefined;
  required?: boolean | undefined;
}

function NativeHarness({ initial, required = false }: NativeHarnessProps) {
  const [value, setValue] = useState<string | undefined>(initial);
  const control = required
    ? { ...CONTROL, 'aria-label': 'Country (required)', 'aria-required': true }
    : CONTROL;
  return (
    <NativeSelectControl
      control={control}
      label="Country"
      options={COUNTRIES}
      value={value}
      onValueChange={setValue}
      placeholder="Choose a country"
      name={undefined}
    />
  );
}

describe('SelectField on native, run through the DOM', () => {
  it('names the field after its label and the current choice', () => {
    renderInTheme(<NativeHarness initial="gb" />);

    expect(screen.getByRole('button', { name: 'Country, United Kingdom' })).toBeVisible();
  });

  it('says a required field is required in its name, since native has no required state', () => {
    renderInTheme(<NativeHarness required />);

    expect(
      screen.getByRole('button', { name: 'Country (required), Choose a country' })
    ).toBeVisible();
  });

  it('opens a radio list under the field when the app gives no picker, and closes after a choice', async () => {
    const { user } = renderInTheme(<NativeHarness />);
    const trigger = screen.getByRole('button', { name: 'Country, Choose a country' });

    await user.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await user.click(
      within(screen.getByRole('radiogroup', { name: 'Country' })).getByRole('radio', {
        name: 'France',
      })
    );

    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Country, France' })).toBeVisible();
  });

  it('marks the chosen option as checked in the list', async () => {
    const { user } = renderInTheme(<NativeHarness initial="ie" />);

    await user.click(screen.getByRole('button', { name: 'Country, Ireland' }));

    expect(screen.getByRole('radio', { name: 'Ireland' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: 'France' })).toHaveAttribute('aria-checked', 'false');
  });

  it('uses the app picker when there is one, and keeps the value when the person cancels', async () => {
    const pickOption = vi
      .fn<PickOption>()
      .mockResolvedValueOnce('fr')
      .mockResolvedValueOnce(undefined);
    const user = userEvent.setup();
    render(
      <TestProvider>
        <PlatformProvider pickOption={pickOption}>
          <NativeHarness />
        </PlatformProvider>
      </TestProvider>
    );

    await user.click(screen.getByRole('button', { name: 'Country, Choose a country' }));
    expect(pickOption).toHaveBeenCalledWith({
      title: 'Country',
      options: COUNTRIES,
      value: undefined,
    });
    await user.click(screen.getByRole('button', { name: 'Country, France' }));

    expect(screen.getByRole('button', { name: 'Country, France' })).toBeVisible();
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument();
  });
});
