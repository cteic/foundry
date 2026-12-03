'use client';

import { useId, type AriaAttributes, type ReactNode } from 'react';

import { fieldDescription } from './lib/field-description.js';
import { joinDefined } from './lib/join-defined.js';

/** The props every field variant adds to its native control. */
export interface FieldBaseProps {
  label: string;
  hint?: string | undefined;
  error?: string | undefined;
}

/** What a field variant spreads onto its control so the label, hint and error point at it. */
export interface FieldControlProps {
  id: string;
  className: string;
  required: boolean | undefined;
  'aria-invalid': AriaAttributes['aria-invalid'];
  'aria-describedby': string | undefined;
}

export interface FieldFrameProps extends FieldBaseProps {
  id: string | undefined;
  required: boolean | undefined;
  className: string | undefined;
  describedBy: string | undefined;
  invalid: AriaAttributes['aria-invalid'];
  /** Shown at the end of the label row, such as a range field's current value. */
  labelAside?: ReactNode;
  children: (control: FieldControlProps) => ReactNode;
}

/**
 * Renders the label, hint and error around one native control and wires them together for screen
 * readers. Each field variant passes a function that renders its control with the given props.
 */
export function FieldFrame({
  label,
  hint,
  error,
  id,
  required,
  className,
  describedBy: describedByProp,
  invalid = false,
  labelAside,
  children,
}: FieldFrameProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const { hintId, errorId, hasHint, hasError, describedBy } = fieldDescription(controlId, {
    hint,
    error,
    describedByProp,
  });

  return (
    <div className={joinDefined(['cteic-field', className])}>
      <FieldLabelRow label={label} controlId={controlId} required={required} aside={labelAside} />
      {hasHint && (
        <p id={hintId} className="cteic-field__hint">
          {hint}
        </p>
      )}
      {children({
        id: controlId,
        className: 'cteic-field__input',
        required,
        'aria-invalid': hasError ? true : invalid,
        'aria-describedby': describedBy,
      })}
      {hasError && (
        <p id={errorId} className="cteic-field__error">
          {error}
        </p>
      )}
    </div>
  );
}

interface FieldLabelRowProps {
  label: string;
  controlId: string;
  required: boolean | undefined;
  aside: ReactNode;
}

function FieldLabelRow({ label, controlId, required, aside }: FieldLabelRowProps) {
  const fieldLabel = (
    <label className="cteic-field__label" htmlFor={controlId}>
      {label}
      {required === true && (
        <span className="cteic-field__required" aria-hidden="true">
          {' *'}
        </span>
      )}
    </label>
  );
  if (aside === undefined) return fieldLabel;
  return (
    <div className="cteic-field__label-row">
      {fieldLabel}
      {aside}
    </div>
  );
}
