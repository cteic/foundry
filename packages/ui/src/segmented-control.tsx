'use client';

import { useId, type ComponentPropsWithRef } from 'react';

import type { FieldBaseProps } from './field-frame.js';
import { fieldDescription } from './lib/field-description.js';
import { joinDefined } from './lib/join-defined.js';

export interface SegmentedOption<Value extends string> {
  value: Value;
  label: string;
  isDisabled?: boolean | undefined;
}

export type SegmentedControlSize = 'sm' | 'md';

export interface SegmentedControlProps<Value extends string>
  extends
    Omit<ComponentPropsWithRef<'fieldset'>, 'onChange' | 'children' | 'name'>,
    FieldBaseProps {
  options: readonly SegmentedOption<Value>[];
  value: Value;
  onChange: (value: Value) => void;
  /** The radio group's name. Defaults to a generated one. Set it to submit the value in a form. */
  name?: string | undefined;
  /** Hides the legend visually. Screen readers still read it as the group's name. */
  isLabelHidden?: boolean | undefined;
  size?: SegmentedControlSize | undefined;
}

/**
 * A row of mutually exclusive choices that looks like joined buttons. Underneath it is a native
 * radio group in a fieldset: one tab stop, arrow keys move and select, and the legend names it.
 */
export function SegmentedControl<Value extends string>({
  label,
  hint,
  error,
  options,
  value,
  onChange,
  name,
  isLabelHidden = false,
  size = 'md',
  className,
  'aria-describedby': describedByProp,
  ...rest
}: SegmentedControlProps<Value>) {
  const groupId = useId();
  const { hintId, errorId, hasHint, hasError, describedBy } = fieldDescription(groupId, {
    hint,
    error,
    describedByProp,
  });
  const legendClass = isLabelHidden ? 'cteic-visually-hidden' : 'cteic-field__label';
  return (
    <fieldset
      className={joinDefined(['cteic-segmented', `cteic-segmented--${size}`, className])}
      aria-describedby={describedBy}
      {...rest}
    >
      <legend className={legendClass}>{label}</legend>
      {hasHint && (
        <p id={hintId} className="cteic-field__hint">
          {hint}
        </p>
      )}
      <SegmentedOptions
        options={options}
        value={value}
        name={name ?? groupId}
        onChange={onChange}
      />
      {hasError && (
        <p id={errorId} className="cteic-field__error">
          {error}
        </p>
      )}
    </fieldset>
  );
}

interface SegmentedOptionsProps<Value extends string> {
  options: readonly SegmentedOption<Value>[];
  value: Value;
  name: string;
  onChange: (value: Value) => void;
}

function SegmentedOptions<Value extends string>({
  options,
  value,
  name,
  onChange,
}: SegmentedOptionsProps<Value>) {
  return (
    <div className="cteic-segmented__options">
      {options.map((option) => (
        <label key={option.value} className="cteic-segmented__option">
          <input
            type="radio"
            className="cteic-segmented__input"
            name={name}
            value={option.value}
            checked={option.value === value}
            disabled={option.isDisabled}
            onChange={() => {
              onChange(option.value);
            }}
          />
          <span className="cteic-segmented__text">{option.label}</span>
        </label>
      ))}
    </div>
  );
}
