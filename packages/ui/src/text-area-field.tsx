'use client';

import type { ComponentPropsWithRef } from 'react';

import { FieldFrame, type FieldBaseProps } from './field-frame.js';

export interface TextAreaFieldProps extends ComponentPropsWithRef<'textarea'>, FieldBaseProps {}

export function TextAreaField({
  label,
  hint,
  error,
  id,
  required,
  className,
  'aria-describedby': describedBy,
  'aria-invalid': invalid,
  ...rest
}: TextAreaFieldProps) {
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
        <textarea
          {...control}
          className={`${control.className} cteic-field__input--multiline`}
          {...rest}
        />
      )}
    </FieldFrame>
  );
}
