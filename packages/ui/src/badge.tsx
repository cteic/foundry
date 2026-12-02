import type { ComponentPropsWithRef } from 'react';

import { joinDefined } from './lib/join-defined.js';

export type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info';

export interface BadgeProps extends ComponentPropsWithRef<'span'> {
  tone?: BadgeTone | undefined;
}

export function Badge({ tone = 'neutral', className, ...rest }: BadgeProps) {
  const classes = joinDefined(['cteic-badge', `cteic-badge--${tone}`, className]);
  return <span className={classes} {...rest} />;
}
