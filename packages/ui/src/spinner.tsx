import type { ComponentPropsWithRef } from 'react';

import { joinDefined } from './lib/join-defined.js';

export type SpinnerSize = 'sm' | 'md';

export interface SpinnerProps extends Omit<ComponentPropsWithRef<'span'>, 'children' | 'role'> {
  /** What is loading, read by screen readers. Omit for a decorative spinner. */
  label?: string | undefined;
  size?: SpinnerSize | undefined;
}

/**
 * An indeterminate progress indicator. With a `label` it is a `status` region that a screen reader
 * reads. Without one it is decorative and hidden from the accessibility tree, for a place where
 * text nearby already says what is happening, such as a loading button.
 */
export function Spinner({ label, size = 'md', className, ...rest }: SpinnerProps) {
  const classes = joinDefined(['cteic-spinner', `cteic-spinner--${size}`, className]);
  if (label === undefined || label === '') {
    return (
      <span className={classes} aria-hidden="true" {...rest}>
        <span className="cteic-spinner__ring" />
      </span>
    );
  }
  return (
    <span className={classes} role="status" {...rest}>
      <span className="cteic-spinner__ring" aria-hidden="true" />
      <span className="cteic-visually-hidden">{label}</span>
    </span>
  );
}
