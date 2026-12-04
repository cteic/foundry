import { styled, Text, View, type GetProps } from '@tamagui/core';
import { useId, type ReactNode } from 'react';

import { isTextContent } from './lib/is-text-content.js';

const TableFrame = styled(View, { name: 'Table', render: 'table', role: 'table', gap: 'sm' });

const TableCaption = styled(Text, {
  name: 'TableCaption',
  render: 'caption',
  fontFamily: 'body',
  fontSize: 'md',
  fontWeight: '600',
  color: 'text',
  textAlign: 'left',
});

/** The header rows of a table. */
export const TableHead = styled(View, { name: 'TableHead', render: 'thead', role: 'rowgroup' });

/** The data rows of a table. */
export const TableBody = styled(View, { name: 'TableBody', render: 'tbody', role: 'rowgroup' });

/** One row. Its cells share the width equally, and long text wraps, so the table never scrolls sideways. */
export const TableRow = styled(View, {
  name: 'TableRow',
  render: 'tr',
  role: 'row',
  flexDirection: 'row',
  borderBottomWidth: 1,
  borderColor: 'border',
});

const cellStyle = { flex: 1, minWidth: 0, paddingVertical: 'sm', paddingHorizontal: 'sm' } as const;

const HeaderCellFrame = styled(View, { name: 'TableHeaderCell', render: 'th', ...cellStyle });

const CellFrame = styled(View, { name: 'TableCell', render: 'td', role: 'cell', ...cellStyle });

const CellText = styled(Text, {
  name: 'TableCellText',
  fontFamily: 'body',
  fontSize: 'sm',
  color: 'text',
  // A browser centres header cells by default.
  textAlign: 'left',

  variants: {
    isHeader: {
      true: { fontWeight: '600' },
    },
    isNumeric: {
      // Right-aligned tabular figures, so digits line up down the column.
      true: { textAlign: 'right', fontVariant: ['tabular-nums'] },
    },
  } as const,
});

export interface TableProps extends Omit<GetProps<typeof TableFrame>, 'children'> {
  /** Names the table for screen readers and shows above it. */
  caption: string;
  children?: ReactNode;
}

/**
 * A data table. It uses the table elements on the web and the matching roles everywhere, so a
 * screen reader announces rows, columns and headers on each platform.
 */
export function Table({ caption, children, ...rest }: TableProps) {
  const captionId = useId();
  return (
    <TableFrame aria-labelledby={captionId} {...rest}>
      <TableCaption id={captionId}>{caption}</TableCaption>
      {children}
    </TableFrame>
  );
}

export type TableHeaderScope = 'col' | 'row';

export interface TableHeaderCellProps extends Omit<GetProps<typeof HeaderCellFrame>, 'children'> {
  /** Which cells the header names. Use `row` for the first cell of a body row. */
  scope?: TableHeaderScope | undefined;
  /** Right-aligns the header over a column of numbers. */
  isNumeric?: boolean | undefined;
  children: string;
}

export function TableHeaderCell({
  scope = 'col',
  isNumeric = false,
  children,
  ...rest
}: TableHeaderCellProps) {
  // `scope` is a DOM attribute, so it is spread, not typed. Native reads the role.
  const scopeAttribute: object = { scope };
  return (
    <HeaderCellFrame
      role={scope === 'row' ? 'rowheader' : 'columnheader'}
      {...scopeAttribute}
      {...rest}
    >
      <CellText isHeader isNumeric={isNumeric}>
        {children}
      </CellText>
    </HeaderCellFrame>
  );
}

export interface TableCellProps extends Omit<GetProps<typeof CellFrame>, 'children'> {
  /** Right-aligns the value and uses tabular figures. Applies to a text child. */
  isNumeric?: boolean | undefined;
  /** Text, or a component such as a badge. */
  children?: ReactNode;
}

export function TableCell({ isNumeric = false, children, ...rest }: TableCellProps) {
  const content = isTextContent(children) ? (
    <CellText isNumeric={isNumeric}>{children}</CellText>
  ) : (
    children
  );
  return <CellFrame {...rest}>{content}</CellFrame>;
}
