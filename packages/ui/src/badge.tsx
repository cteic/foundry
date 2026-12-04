import type { ComponentPropsWithRef } from 'react';

import { badgeClasses, type BadgeTone } from './lib/badge-classes.js';

export type { BadgeTone } from './lib/badge-classes.js';

export interface BadgeProps extends ComponentPropsWithRef<'span'> {
  tone?: BadgeTone | undefined;
}

export function Badge({ tone = 'neutral', className, ...rest }: BadgeProps) {
  const classes = badgeClasses(tone, className);
  return <span className={classes} {...rest} />;
}
