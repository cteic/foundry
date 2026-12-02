import type { ComponentPropsWithRef } from 'react';

import { joinDefined } from './lib/join-defined.js';
import { truncateMiddle } from './lib/truncate-middle.js';

const DEFAULT_HEAD = 6;
const DEFAULT_TAIL = 4;

export interface MonoValueProps extends Omit<ComponentPropsWithRef<'span'>, 'children'> {
  /** The full value, such as a hash, an address or an ID. */
  value: string;
  /** Characters kept at the start. */
  head?: number | undefined;
  /** Characters kept at the end. */
  tail?: number | undefined;
}

export function MonoValue({
  value,
  head = DEFAULT_HEAD,
  tail = DEFAULT_TAIL,
  className,
  ...rest
}: MonoValueProps) {
  const shortened = truncateMiddle(value, { head, tail });
  const classes = joinDefined(['cteic-mono', className]);
  if (shortened === value) {
    return (
      <span className={classes} {...rest}>
        {value}
      </span>
    );
  }
  return (
    <span className={classes} title={value} {...rest}>
      <span aria-hidden="true">{shortened}</span>
      <span className="cteic-visually-hidden">{value}</span>
    </span>
  );
}
