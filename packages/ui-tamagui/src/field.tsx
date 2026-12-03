import { styled, Text, View } from '@tamagui/core';
import { Input, type InputProps } from '@tamagui/input';
import { useId } from 'react';

const FieldFrame = styled(View, { name: 'Field', gap: 'xs' });

const FieldLabel = styled(Text, {
  name: 'FieldLabel',
  render: 'label',
  fontFamily: 'body',
  fontSize: 'md',
  fontWeight: '600',
  color: 'text',
});

const FieldHint = styled(Text, {
  name: 'FieldHint',
  fontFamily: 'body',
  fontSize: 'md',
  color: 'textMuted',
});

const FieldError = styled(Text, {
  name: 'FieldError',
  fontFamily: 'body',
  fontSize: 'md',
  fontWeight: '600',
  color: 'errorText',
});

const FieldInput = styled(Input, {
  name: 'FieldInput',
  minHeight: 'controlMd',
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
    disabled: {
      true: { cursor: 'not-allowed', borderStyle: 'dashed', backgroundColor: 'neutralBg' },
    },
    invalid: {
      // A thicker border as well as a new colour, so the state does not rest on colour alone.
      true: { borderColor: 'danger', borderWidth: 2 },
    },
  } as const,
});

function joinIds(ids: readonly (string | false | undefined)[]): string | undefined {
  const present = ids.filter((id) => typeof id === 'string' && id !== '');
  return present.length > 0 ? present.join(' ') : undefined;
}

export interface FieldProps extends Omit<InputProps, 'children' | 'disabled'> {
  disabled?: boolean | undefined;
  label: string;
  hint?: string | undefined;
  error?: string | undefined;
  required?: boolean | undefined;
  /** The word shown after the label of a required field. Pass a translation on a page not in English. */
  requiredText?: string | undefined;
}

function isPresent(text: string | undefined): text is string {
  return text !== undefined && text !== '';
}

interface FieldMessageProps {
  id: string;
  text: string | undefined;
}

function Hint({ id, text }: FieldMessageProps) {
  return isPresent(text) ? <FieldHint id={id}>{text}</FieldHint> : null;
}

function ErrorMessage({ id, text }: FieldMessageProps) {
  if (!isPresent(text)) {
    return null;
  }
  return (
    <FieldError id={id} role="alert">
      {text}
    </FieldError>
  );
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
  requiredText = 'required',
  disabled = false,
  'aria-describedby': describedBy,
  ...rest
}: FieldProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const hintId = `${controlId}-hint`;
  const errorId = `${controlId}-error`;

  return (
    <FieldFrame>
      <FieldLabel htmlFor={controlId}>
        {label}
        {required && <Text aria-hidden>{` (${requiredText})`}</Text>}
      </FieldLabel>
      <Hint id={hintId} text={hint} />
      <FieldInput
        id={controlId}
        invalid={isPresent(error)}
        disabled={disabled}
        aria-label={label}
        aria-required={required}
        aria-invalid={isPresent(error)}
        aria-describedby={joinIds([
          isPresent(hint) && hintId,
          isPresent(error) && errorId,
          describedBy,
        ])}
        {...rest}
      />
      <ErrorMessage id={errorId} text={error} />
    </FieldFrame>
  );
}
