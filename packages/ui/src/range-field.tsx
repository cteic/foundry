'use client';

import { useId, type ComponentPropsWithRef } from 'react';

import { FieldFrame, type FieldBaseProps } from './field-frame.js';
import { joinDefined } from './lib/join-defined.js';

export interface RangeFieldProps
  extends
    Omit<
      ComponentPropsWithRef<'input'>,
      'type' | 'value' | 'defaultValue' | 'onChange' | 'min' | 'max' | 'step'
    >,
    FieldBaseProps {
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step?: number | undefined;
  /** Turns the number into the words shown and read aloud, such as `'2,500 sats'`. */
  formatValue?: ((value: number) => string) | undefined;
}

/**
 * A labelled native range input with its current value shown in an `<output>` beside the label.
 * The formatted value is also the slider's `aria-valuetext`, so a screen reader reads the words.
 */
export function RangeField({
  label,
  hint,
  error,
  id,
  required,
  className,
  'aria-describedby': describedBy,
  'aria-invalid': invalid,
  value,
  onChange,
  step = 1,
  formatValue = String,
  ...rest
}: RangeFieldProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const formatted = formatValue(value);
  return (
    <FieldFrame
      label={label}
      hint={hint}
      error={error}
      id={controlId}
      required={required}
      className={joinDefined(['cteic-range', className])}
      describedBy={describedBy}
      invalid={invalid}
      labelAside={<RangeOutput controlId={controlId} text={formatted} />}
    >
      {(control) => (
        <input
          {...control}
          type="range"
          step={step}
          value={value}
          aria-valuetext={formatted}
          onChange={(event) => {
            onChange(Number(event.currentTarget.value));
          }}
          {...rest}
        />
      )}
    </FieldFrame>
  );
}

interface RangeOutputProps {
  controlId: string;
  text: string;
}

/**
 * The visible value. `<output>` is a live region by default; the slider already reads its own
 * value text, so this one is silenced to stop every step being read twice.
 */
function RangeOutput({ controlId, text }: RangeOutputProps) {
  return (
    <output className="cteic-range__output" htmlFor={controlId} aria-live="off">
      {text}
    </output>
  );
}
