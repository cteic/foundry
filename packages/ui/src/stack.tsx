import type { ComponentPropsWithRef } from 'react';

import {
  stackClasses,
  type StackAlign,
  type StackDirection,
  type StackGap,
} from './lib/stack-classes.js';

export type { StackDirection, StackGap, StackAlign } from './lib/stack-classes.js';

export interface StackProps extends ComponentPropsWithRef<'div'> {
  direction?: StackDirection | undefined;
  gap?: StackGap | undefined;
  align?: StackAlign | undefined;
  shouldWrap?: boolean | undefined;
}

export function Stack({
  direction = 'vertical',
  gap = 'md',
  align = 'stretch',
  shouldWrap = false,
  className,
  ...rest
}: StackProps) {
  const classes = stackClasses({ direction, gap, align, shouldWrap, className });
  return <div className={classes} {...rest} />;
}
