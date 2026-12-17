import { styled } from '@tamagui/core';
import { Input, type InputProps } from '@tamagui/input';

import {
  controlStyle,
  controlVariants,
  FieldShell,
  webRequired,
  type FieldBaseProps,
} from './field-frame.js';

export const FieldInput = styled(Input, {
  name: 'FieldInput',
  ...controlStyle,
  variants: controlVariants,
});

export interface FieldProps
  extends Omit<InputProps, 'children' | keyof FieldBaseProps>, FieldBaseProps {}

/** A single-line text input with a label, an optional hint and an optional error. */
export function Field({
  label,
  hint,
  error,
  required,
  requiredText,
  disabled,
  id,
  'aria-describedby': describedBy,
  ...rest
}: FieldProps) {
  return (
    <FieldShell
      label={label}
      hint={hint}
      error={error}
      required={required}
      requiredText={requiredText}
      disabled={disabled}
      id={id}
      aria-describedby={describedBy}
    >
      {(control) => (
        <FieldInput {...control} {...webRequired(control['aria-required'])} {...rest} />
      )}
    </FieldShell>
  );
}
