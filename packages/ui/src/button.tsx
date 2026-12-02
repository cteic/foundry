import type { ComponentPropsWithRef } from 'react';

import { joinDefined } from './lib/join-defined.js';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md';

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
  const classes = joinDefined([
    'cteic-button',
    `cteic-button--${variant}`,
    `cteic-button--${size}`,
    className,
  ]);
  return <button type={type} className={classes} {...rest} />;
}
