import type { ComponentPropsWithRef } from 'react';

import { joinDefined } from './lib/join-defined.js';

export interface SkeletonProps extends Omit<
  ComponentPropsWithRef<'span'>,
  'children' | 'style' | 'role'
> {
  /** A CSS length, such as `'12ch'` or `'100%'`. Match the content that will replace it. */
  width?: string | undefined;
  /** A CSS length. `'1em'` matches one line of the surrounding text. */
  height?: string | undefined;
}

/**
 * A placeholder that holds the space of content still loading, so nothing moves when it arrives.
 * It is hidden from screen readers: say what is loading once, on the container, not per shape.
 */
export function Skeleton({ width = '100%', height = '1em', className, ...rest }: SkeletonProps) {
  return (
    <span
      className={joinDefined(['cteic-skeleton', className])}
      style={{ width, height }}
      aria-hidden="true"
      {...rest}
    />
  );
}
