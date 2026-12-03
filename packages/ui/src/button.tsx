import type { ComponentPropsWithRef, MouseEvent } from 'react';

import { buttonClasses, type ButtonSize, type ButtonVariant } from './lib/button-classes.js';
import { Spinner } from './spinner.js';

export type { ButtonVariant, ButtonSize } from './lib/button-classes.js';

export interface ButtonProps extends ComponentPropsWithRef<'button'> {
  variant?: ButtonVariant | undefined;
  size?: ButtonSize | undefined;
  /**
   * Shows a spinner over the label, keeps the button's width, sets `aria-busy` and
   * `aria-disabled`, and ignores clicks and key presses. The button stays focusable, unlike
   * `disabled`, so a keyboard user keeps their place.
   */
  isLoading?: boolean | undefined;
}

export function Button({
  variant = 'primary',
  size = 'md',
  type = 'button',
  isLoading = false,
  className,
  children,
  ...rest
}: ButtonProps) {
  const classes = buttonClasses(variant, size, className);
  if (!isLoading) {
    return (
      <button type={type} className={classes} {...rest}>
        {children}
      </button>
    );
  }
  return (
    <button
      type={type}
      className={classes}
      {...rest}
      aria-busy="true"
      aria-disabled="true"
      onClick={ignoreActivation}
    >
      <span className="cteic-button__label">{children}</span>
      <span className="cteic-button__spinner">
        <Spinner size="sm" />
      </span>
    </button>
  );
}

/** Stops a click, and the form submission a submit button would start, while the button loads. */
function ignoreActivation(event: MouseEvent<HTMLButtonElement>) {
  event.preventDefault();
}
