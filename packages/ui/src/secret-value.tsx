'use client';

import { useId, useState, type ComponentPropsWithRef } from 'react';

import { CopyButton, type CopyButtonProps } from './copy-button.js';
import { joinDefined } from './lib/join-defined.js';
import { describeMaskedSecret, maskSecret } from './lib/mask-secret.js';
import { RevealToggle } from './reveal-toggle.js';

export interface SecretValueProps extends Omit<ComponentPropsWithRef<'div'>, 'children'> {
  /** What the value is, such as "API key". Shown above it and added to the buttons' names. */
  label: string;
  /** The secret. It is copied in full even while masked. */
  value: string;
  /** How many trailing characters stay visible while masked, to tell secrets apart. */
  visibleTail?: number | undefined;
  /** What a screen reader hears in place of the masked value. */
  hiddenLabel?: string | undefined;
  revealLabel?: string | undefined;
  copyLabel?: string | undefined;
  /** `false` leaves out the copy button. */
  isCopyable?: boolean | undefined;
  copy?: CopyButtonProps['copy'];
  onCopied?: CopyButtonProps['onCopied'];
  onCopyError?: CopyButtonProps['onCopyError'];
}

/**
 * A read-only secret, such as an API key or a token, masked until the user reveals it. The copy
 * button copies the full value without revealing it on screen.
 */
export function SecretValue({
  label,
  value,
  visibleTail = 0,
  hiddenLabel = 'Hidden',
  revealLabel = 'Show',
  copyLabel = 'Copy',
  isCopyable = true,
  className,
  ...rest
}: SecretValueProps) {
  const { copy, onCopied, onCopyError, ...groupProps } = rest;
  const copyOptions = { copy, onCopied, onCopyError };
  const [isRevealed, setIsRevealed] = useState(false);
  const labelId = useId();
  return (
    <div
      className={joinDefined(['cteic-secret-value', className])}
      role="group"
      aria-labelledby={labelId}
      {...groupProps}
    >
      <span id={labelId} className="cteic-secret-value__label">
        {label}
      </span>
      <span className="cteic-secret-value__row">
        <SecretText
          value={value}
          isRevealed={isRevealed}
          visibleTail={visibleTail}
          hiddenLabel={hiddenLabel}
        />
        <RevealToggle
          label={label}
          revealLabel={revealLabel}
          isRevealed={isRevealed}
          size="sm"
          onToggle={() => {
            setIsRevealed((current) => !current);
          }}
        />
        {isCopyable && (
          <CopyButton value={value} label={copyLabel} context={label} {...copyOptions} />
        )}
      </span>
    </div>
  );
}

interface SecretTextProps {
  value: string;
  isRevealed: boolean;
  visibleTail: number;
  hiddenLabel: string;
}

function SecretText({ value, isRevealed, visibleTail, hiddenLabel }: SecretTextProps) {
  if (isRevealed) return <code className="cteic-secret-value__value">{value}</code>;
  const { mask, tail } = maskSecret(value, visibleTail);
  return (
    <code className="cteic-secret-value__value" data-masked="true">
      <span aria-hidden="true">
        {mask}
        {tail}
      </span>
      <span className="cteic-visually-hidden">{describeMaskedSecret(hiddenLabel, tail)}</span>
    </code>
  );
}
