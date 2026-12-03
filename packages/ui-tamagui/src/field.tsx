import { styled, Text, View } from '@tamagui/core';
import { Input, type InputProps } from '@tamagui/input';
import { useId } from 'react';

const FieldFrame = styled(View, { name: 'Field', gap: 'xs' });

const FieldLabel = styled(Text, {
  name: 'FieldLabel',
  render: 'label',
  fontFamily: 'body',
  fontSize: 'sm',
  fontWeight: '600',
  color: 'text',
});

const FieldHint = styled(Text, {
  name: 'FieldHint',
  fontFamily: 'body',
  fontSize: 'sm',
  color: 'textMuted',
});

const FieldError = styled(Text, {
  name: 'FieldError',
  fontFamily: 'body',
  fontSize: 'sm',
  color: 'errorText',
});

const FieldInput = styled(Input, {
  name: 'FieldInput',
  height: 'controlMd',
  paddingHorizontal: 'sm',
  borderRadius: 'sm',
  borderWidth: 1,
  borderColor: 'borderStrong',
  backgroundColor: 'bg',
  color: 'text',
  fontFamily: 'body',
  fontSize: 'md',
  outlineColor: { 'focus-visible': 'focus' },
  outlineWidth: { 'focus-visible': 2 },
  outlineStyle: { 'focus-visible': 'solid' },
  outlineOffset: { 'focus-visible': 2 },

  variants: {
    invalid: {
      true: { borderColor: 'danger' },
    },
  } as const,
});

function joinIds(ids: readonly (string | false | undefined)[]): string | undefined {
  const present = ids.filter((id) => typeof id === 'string' && id !== '');
  return present.length > 0 ? present.join(' ') : undefined;
}

export interface FieldProps extends Omit<InputProps, 'children'> {
  label: string;
  hint?: string | undefined;
  error?: string | undefined;
  required?: boolean | undefined;
}

/**
 * A label, a text input, an optional hint and an optional error, wired together for screen
 * readers. On the web the label points at the input by id. On native the input carries the label.
 */
export function Field({
  label,
  hint,
  error,
  id,
  required = false,
  'aria-describedby': describedBy,
  ...rest
}: FieldProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const hintId = `${controlId}-hint`;
  const errorId = `${controlId}-error`;
  const hasHint = hint !== undefined && hint !== '';
  const hasError = error !== undefined && error !== '';

  return (
    <FieldFrame>
      <FieldLabel htmlFor={controlId}>
        {label}
        {required && <Text aria-hidden>{' *'}</Text>}
      </FieldLabel>
      {hasHint && <FieldHint id={hintId}>{hint}</FieldHint>}
      <FieldInput
        id={controlId}
        invalid={hasError}
        aria-label={label}
        aria-required={required}
        aria-invalid={hasError}
        aria-describedby={joinIds([hasHint && hintId, hasError && errorId, describedBy])}
        {...rest}
      />
      {hasError && (
        <FieldError id={errorId} role="alert">
          {error}
        </FieldError>
      )}
    </FieldFrame>
  );
}
