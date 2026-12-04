import { isWeb, styled, Text, View } from '@tamagui/core';
import { useId, type ReactNode } from 'react';

import {
  accessibleLabel,
  fieldDescribedBy,
  fieldMessageIds,
  isPresent,
  requiredSuffix,
} from './lib/field-text.js';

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

/** The look every text control shares. Each field variant spreads it into its own `styled()` call. */
export const controlStyle = {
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
} as const;

/**
 * The dashed outline every disabled control shows. It is drawn as an inset outline over a clear
 * border, not as a dashed border: Tamagui splits a border into four side widths on native, and
 * Android draws a dashed border only when it has one width, so it came out solid there.
 */
export const disabledOutline = {
  borderColor: 'transparent',
  outlineWidth: 1,
  outlineStyle: 'dashed',
  outlineColor: 'borderStrong',
  outlineOffset: -1,
} as const;

export const controlVariants = {
  disabled: {
    true: { cursor: 'not-allowed', backgroundColor: 'neutralBg', ...disabledOutline },
  },
  invalid: {
    // A thicker border as well as a new colour, so the state does not rest on colour alone.
    true: { borderColor: 'danger', borderWidth: 2 },
  },
} as const;

/** The props every field variant adds to its control. */
export interface FieldBaseProps {
  label: string;
  hint?: string | undefined;
  error?: string | undefined;
  required?: boolean | undefined;
  /** The word shown after the label of a required field. Pass a translation on a page not in English. */
  requiredText?: string | undefined;
  disabled?: boolean | undefined;
  id?: string | undefined;
  'aria-describedby'?: string | undefined;
}

/**
 * The browser's `required` attribute, on the web only. It stops a form submitting while the
 * control is empty. Native has no forms, and `aria-required` already tells its screen reader.
 */
export function webRequired(required: boolean): { required?: boolean } {
  return isWeb ? { required } : {};
}

/** What a field variant spreads onto its control, so the label, hint and error point at it. */
export interface FieldControlProps {
  id: string;
  invalid: boolean;
  disabled: boolean;
  'aria-label': string;
  'aria-required': boolean;
  'aria-invalid': boolean;
  'aria-describedby': string | undefined;
}

export interface FieldShellProps extends FieldBaseProps {
  children: (control: FieldControlProps) => ReactNode;
}

interface HintProps {
  id: string;
  text: string | undefined;
}

interface ErrorMessageProps {
  id: string;
  text: string | undefined;
}

function Hint({ id, text }: HintProps) {
  return isPresent(text) ? <FieldHint id={id}>{text}</FieldHint> : null;
}

function ErrorMessage({ id, text }: ErrorMessageProps) {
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
 * Renders the label, hint and error around one control and wires them together for screen
 * readers. On the web the label points at the control by id. On native the control carries the
 * label. Each field variant passes a function that renders its control with the given props.
 */
export function FieldShell({
  label,
  hint,
  error,
  required = false,
  requiredText = 'required',
  disabled = false,
  id,
  'aria-describedby': describedBy,
  children,
}: FieldShellProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const { hintId, errorId } = fieldMessageIds(controlId);

  return (
    <FieldFrame>
      <FieldLabel htmlFor={controlId}>
        {label}
        {required && <Text aria-hidden>{requiredSuffix(requiredText)}</Text>}
      </FieldLabel>
      <Hint id={hintId} text={hint} />
      {children({
        id: controlId,
        invalid: isPresent(error),
        disabled,
        'aria-label': accessibleLabel(label, required, requiredText),
        'aria-required': required,
        'aria-invalid': isPresent(error),
        'aria-describedby': fieldDescribedBy({ hintId, errorId, hint, error, describedBy }),
      })}
      <ErrorMessage id={errorId} text={error} />
    </FieldFrame>
  );
}
