import { styled } from '@tamagui/core';
import { TextArea } from '@tamagui/input';
import type { ComponentProps } from 'react';

import {
  controlStyle,
  controlVariants,
  FieldShell,
  webRequired,
  type FieldBaseProps,
} from './field-frame.js';

const FieldTextArea = styled(TextArea, {
  name: 'FieldTextArea',
  ...controlStyle,
  minHeight: 96,
  paddingVertical: 'sm',
  variants: controlVariants,
});

type TextAreaProps = ComponentProps<typeof TextArea>;

export interface TextAreaFieldProps
  extends Omit<TextAreaProps, 'children' | keyof FieldBaseProps>, FieldBaseProps {}

/** A multi-line text input with a label, an optional hint and an optional error. */
export function TextAreaField({
  label,
  hint,
  error,
  required,
  requiredText,
  disabled,
  id,
  'aria-describedby': describedBy,
  ...rest
}: TextAreaFieldProps) {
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
        <FieldTextArea {...control} {...webRequired(control['aria-required'])} {...rest} />
      )}
    </FieldShell>
  );
}
