'use client';

import type { ComponentPropsWithRef } from 'react';

import { FieldFrame, type FieldBaseProps } from './field-frame.js';

export interface FieldProps extends ComponentPropsWithRef<'input'>, FieldBaseProps {}

export function Field({
  label,
  hint,
  error,
  id,
  required,
  className,
  'aria-describedby': describedBy,
  'aria-invalid': invalid,
  ...rest
}: FieldProps) {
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
      {(control) => <input {...control} {...rest} />}
    </FieldFrame>
  );
}
