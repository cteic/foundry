import type { ComponentPropsWithRef } from 'react';

import { buttonClasses, type ButtonSize, type ButtonVariant } from './lib/button-classes.js';

export type { ButtonVariant, ButtonSize } from './lib/button-classes.js';

export interface ButtonProps extends ComponentPropsWithRef<'button'> {
  variant?: ButtonVariant | undefined;
  size?: ButtonSize | undefined;
}

export function Button({
  variant = 'primary',
  size = 'md',
  type = 'button',
  className,
  ...rest
}: ButtonProps) {
  const classes = buttonClasses(variant, size, className);
  return <button type={type} className={classes} {...rest} />;
}
