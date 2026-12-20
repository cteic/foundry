import type { ComponentPropsWithRef } from 'react';

import { joinDefined } from './lib/join-defined.js';

export type LinkProps = ComponentPropsWithRef<'a'>;

export function Link({ className, children, ...rest }: LinkProps) {
  const classes = joinDefined(['cteic-link', className]);
  return (
    <a className={classes} {...rest}>
      {children}
    </a>
  );
}
