'use client';

import type { ComponentPropsWithRef } from 'react';

import { FieldFrame, type FieldBaseProps } from './field-frame.js';

export interface SelectFieldProps extends ComponentPropsWithRef<'select'>, FieldBaseProps {}

/** A native `<select>` with a label, hint and error. Pass `<option>` elements as children. */
export function SelectField({
  label,
  hint,
  error,
  id,
  required,
  className,
  'aria-describedby': describedBy,
  'aria-invalid': invalid,
  ...rest
}: SelectFieldProps) {
  return (
    <FieldFrame
      label={label}
      hint={hint}
      error={error}
      id={id}
      required={required}
      className={className}
      describedBy={describedBy}
      invalid={invalid}
    >
      {(control) => (
        <select
          {...control}
          className={`${control.className} cteic-field__input--select`}
          {...rest}
        />
      )}
    </FieldFrame>
  );
}
