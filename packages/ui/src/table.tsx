'use client';

import { useId, type ComponentPropsWithRef, type ReactNode } from 'react';

import { joinDefined } from './lib/join-defined.js';

export interface TableProps extends Omit<ComponentPropsWithRef<'table'>, 'children'> {
  /** Names the table for screen readers and labels its scroll region. */
  caption: ReactNode;
  children?: ReactNode;
}

/**
 * A data table in a scroll region. The region takes keyboard focus, so a wide table scrolls with
 * the arrow keys, and the caption names both the region and the table.
 */
export function Table({ caption, className, children, ...rest }: TableProps) {
  const captionId = useId();
  return (
    // eslint-disable-next-line jsx-a11y-x/no-noninteractive-tabindex -- a scroll region must take keyboard focus
    <section className="cteic-table-wrap" aria-labelledby={captionId} tabIndex={0}>
      <table className={joinDefined(['cteic-table', className])} {...rest}>
        <caption id={captionId} className="cteic-table__caption">
          {caption}
        </caption>
        {children}
      </table>
    </section>
  );
}

export type TableHeaderScope = 'col' | 'row' | 'colgroup' | 'rowgroup';

export interface TableHeaderCellProps extends ComponentPropsWithRef<'th'> {
  /** Which cells the header names. Defaults to `col`; use `row` for the first cell of a body row. */
  scope?: TableHeaderScope | undefined;
  /** Right-aligns the header over a column of numbers. */
  isNumeric?: boolean | undefined;
}

export function TableHeaderCell({
  scope = 'col',
  isNumeric = false,
  className,
  ...rest
}: TableHeaderCellProps) {
  const classes = joinDefined([
    'cteic-table__header',
    isNumeric && 'cteic-table__cell--numeric',
    className,
  ]);
  return <th scope={scope} className={classes} {...rest} />;
}

export interface TableCellProps extends ComponentPropsWithRef<'td'> {
  /** Right-aligns the value and uses tabular figures, so digits line up down the column. */
  isNumeric?: boolean | undefined;
}

export function TableCell({ isNumeric = false, className, ...rest }: TableCellProps) {
  const classes = joinDefined([
    'cteic-table__cell',
    isNumeric && 'cteic-table__cell--numeric',
    className,
  ]);
  return <td className={classes} {...rest} />;
}
