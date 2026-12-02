import { createElement, type ComponentPropsWithRef } from 'react';

import {
  stackClasses,
  type StackAlign,
  type StackDirection,
  type StackGap,
} from './lib/stack-classes.js';

export type { StackDirection, StackGap, StackAlign } from './lib/stack-classes.js';

export type StackElement =
  | 'div'
  | 'ul'
  | 'ol'
  | 'dl'
  | 'section'
  | 'nav'
  | 'aside'
  | 'header'
  | 'footer'
  | 'main'
  | 'article'
  | 'form'
  | 'fieldset';

export interface StackLayoutProps<Element extends StackElement> {
  /** The element to render. Defaults to `div`. */
  as?: Element | undefined;
  direction?: StackDirection | undefined;
  gap?: StackGap | undefined;
  align?: StackAlign | undefined;
  shouldWrap?: boolean | undefined;
}

export type StackProps<Element extends StackElement = 'div'> = StackLayoutProps<Element> &
  Omit<ComponentPropsWithRef<Element>, keyof StackLayoutProps<Element>>;

export function Stack<Element extends StackElement = 'div'>({
  as,
  direction = 'vertical',
  gap = 'md',
  align = 'stretch',
  shouldWrap = false,
  className,
  ...rest
}: StackProps<Element>) {
  const Tag = as ?? 'div';
  const classes = stackClasses({ direction, gap, align, shouldWrap, className });
  // Safari drops list semantics from a list with list-style: none unless it has an explicit role.
  const listRole = Tag === 'ul' || Tag === 'ol' ? 'list' : undefined;
  // createElement takes a tag chosen at runtime without a cast, where JSX needs one.
  return createElement(Tag, { role: listRole, className: classes, ...rest });
}
