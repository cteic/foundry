import type { ComponentPropsWithRef, ReactNode } from 'react';

import { joinDefined } from './lib/join-defined.js';

export interface StatTileProps extends Omit<ComponentPropsWithRef<'dl'>, 'children'> {
  /** What the figure measures, such as "Balance". */
  label: string;
  /** The figure, ready to show: format it before you pass it. */
  value: ReactNode;
  /** A short note under the figure, such as "Updated 2 minutes ago". */
  hint?: string | undefined;
}

export function StatTile({ label, value, hint, className, ...rest }: StatTileProps) {
  const classes = joinDefined(['cteic-stat', className]);
  return (
    <dl className={classes} {...rest}>
      <dt className="cteic-stat__label">{label}</dt>
      <dd className="cteic-stat__value">{value}</dd>
      {hint === undefined ? null : <dd className="cteic-stat__hint">{hint}</dd>}
    </dl>
  );
}
