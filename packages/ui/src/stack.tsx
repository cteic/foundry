import { createElement, type ComponentPropsWithRef } from 'react';

import { joinDefined } from './lib/join-defined.js';

export type StackDirection = 'vertical' | 'horizontal';
export type StackGap = 'none' | 'xs' | 'sm' | 'md' | 'lg' | 'xl';
export type StackAlign = 'start' | 'center' | 'end' | 'stretch' | 'baseline';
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
  const classes = joinDefined([
    'cteic-stack',
    `cteic-stack--${direction}`,
    `cteic-stack--gap-${gap}`,
    `cteic-stack--align-${align}`,
    shouldWrap && 'cteic-stack--wrap',
    className,
  ]);
  // Safari drops list semantics from a list with list-style: none unless it has an explicit role.
  const listRole = Tag === 'ul' || Tag === 'ol' ? 'list' : undefined;
  // createElement takes a tag chosen at runtime without a cast, where JSX needs one.
  return createElement(Tag, { role: listRole, className: classes, ...rest });
}
