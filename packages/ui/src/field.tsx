'use client';

import { useId, type ComponentPropsWithRef } from 'react';

import { joinDefined } from './lib/join-defined.js';

export interface FieldProps extends ComponentPropsWithRef<'input'> {
  label: string;
  hint?: string | undefined;
  error?: string | undefined;
}

export function Field({
  label,
  hint,
  error,
  id,
  required,
  className,
  'aria-describedby': describedByProp,
  ...rest
}: FieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;
  const hasHint = hint !== undefined && hint !== '';
  const hasError = error !== undefined && error !== '';
  const describedBy = joinDefined([hasHint && hintId, hasError && errorId, describedByProp]);

  return (
    <div className={joinDefined(['cteic-field', className])}>
      <label className="cteic-field__label" htmlFor={inputId}>
        {label}
        {required === true && (
          <span className="cteic-field__required" aria-hidden="true">
            {' *'}
          </span>
        )}
      </label>
      {hasHint && (
        <p id={hintId} className="cteic-field__hint">
          {hint}
        </p>
      )}
      <input
        id={inputId}
        className="cteic-field__input"
        required={required}
        aria-invalid={hasError}
        aria-describedby={describedBy}
        {...rest}
      />
      {hasError && (
        <p id={errorId} className="cteic-field__error">
          {error}
        </p>
      )}
    </div>
  );
}
