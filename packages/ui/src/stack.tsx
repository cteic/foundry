import type { ComponentPropsWithRef } from 'react';

import { joinDefined } from './lib/join-defined.js';

export type StackDirection = 'vertical' | 'horizontal';
export type StackGap = 'none' | 'xs' | 'sm' | 'md' | 'lg' | 'xl';
export type StackAlign = 'start' | 'center' | 'end' | 'stretch' | 'baseline';

export interface StackProps extends ComponentPropsWithRef<'div'> {
  direction?: StackDirection;
  gap?: StackGap;
  align?: StackAlign;
  shouldWrap?: boolean;
}

export function Stack({
  direction = 'vertical',
  gap = 'md',
  align = 'stretch',
  shouldWrap = false,
  className,
  ...rest
}: StackProps) {
  const classes = joinDefined([
    'cteic-stack',
    `cteic-stack--${direction}`,
    `cteic-stack--gap-${gap}`,
    `cteic-stack--align-${align}`,
    shouldWrap && 'cteic-stack--wrap',
    className,
  ]);
  return <div className={classes} {...rest} />;
}
