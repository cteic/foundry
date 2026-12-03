'use client';

import { useState, type ComponentPropsWithRef } from 'react';

import { FieldFrame, type FieldBaseProps } from './field-frame.js';
import { RevealToggle } from './reveal-toggle.js';

export interface SecretFieldProps
  extends Omit<ComponentPropsWithRef<'input'>, 'type'>, FieldBaseProps {
  /** The visible text of the reveal button. Its accessible name adds the field label. */
  revealLabel?: string | undefined;
}

/** Browser behaviour that suits a secret. Each can be overridden by passing the prop. */
const SECRET_INPUT_DEFAULTS = {
  autoComplete: 'off',
  autoCapitalize: 'none',
  autoCorrect: 'off',
  spellCheck: false,
} satisfies ComponentPropsWithRef<'input'>;

/**
 * A masked input with a button that shows and hides the value, for passwords, keys and recovery
 * words. Autocorrect, capitalisation and spellcheck are off by default, so the browser neither
 * changes the value nor sends it to a spelling service.
 */
export function SecretField({
  label,
  hint,
  error,
  id,
  required,
  className,
  'aria-describedby': describedBy,
  'aria-invalid': invalid,
  revealLabel = 'Show',
  ...rest
}: SecretFieldProps) {
  const [isRevealed, setIsRevealed] = useState(false);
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
        <div className="cteic-secret">
          <input
            {...control}
            type={isRevealed ? 'text' : 'password'}
            {...SECRET_INPUT_DEFAULTS}
            {...rest}
          />
          <RevealToggle
            label={label}
            revealLabel={revealLabel}
            isRevealed={isRevealed}
            controls={control.id}
            onToggle={() => {
              setIsRevealed((current) => !current);
            }}
          />
        </div>
      )}
    </FieldFrame>
  );
}
