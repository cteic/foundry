import type { ComponentPropsWithRef, ReactNode } from 'react';

import { joinDefined } from './lib/join-defined.js';

export interface DefinitionListProps extends ComponentPropsWithRef<'dl'> {
  /** `Fact` elements. */
  children?: ReactNode;
}

/**
 * Term and description pairs in a grid that fits as many columns as the width allows, each at
 * least 12rem wide. Fill it with `Fact`.
 */
export function DefinitionList({ className, ...rest }: DefinitionListProps) {
  return <dl className={joinDefined(['cteic-facts', className])} {...rest} />;
}

export interface FactProps extends Omit<ComponentPropsWithRef<'div'>, 'children'> {
  /** The name of the fact, rendered as a `dt`. */
  term: ReactNode;
  /** The value, rendered as a `dd`. */
  children: ReactNode;
  /** A secondary line under the value, such as the same amount in another unit. */
  detail?: ReactNode;
  /** Sets the value in the monospace font, for hashes, IDs and amounts. */
  isMono?: boolean | undefined;
}

/** One term and its description. The `div` around them is the grid cell. */
export function Fact({ term, children, detail, isMono = false, className, ...rest }: FactProps) {
  const valueClasses = joinDefined(['cteic-fact__value', isMono && 'cteic-fact__value--mono']);
  return (
    <div className={joinDefined(['cteic-fact', className])} {...rest}>
      <dt className="cteic-fact__term">{term}</dt>
      <dd className={valueClasses}>
        {children}
        {detail !== undefined && <span className="cteic-fact__detail">{detail}</span>}
      </dd>
    </div>
  );
}
