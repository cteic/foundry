import { createElement, type ComponentPropsWithRef } from 'react';

import { textClasses, type TextVariant } from './lib/typography-classes.js';

export type { TextVariant } from './lib/typography-classes.js';

export type TextElement = 'p' | 'span' | 'div' | 'small' | 'strong' | 'em' | 'code';

export interface TextOwnProps<Element extends TextElement> {
  /** Omit to render a `p`. Required for other element specialisations. */
  as?: Element | undefined;
  variant?: TextVariant | undefined;
}

export type TextProps<Element extends TextElement = 'p'> = TextOwnProps<Element> &
  (Element extends 'p' ? unknown : { as: Element }) &
  Omit<ComponentPropsWithRef<Element>, keyof TextOwnProps<Element>>;

/** Body text. `as` picks the element for its meaning, `variant` picks the look. */
export function Text<Element extends TextElement = 'p'>({
  as,
  variant = 'body',
  className,
  ...rest
}: TextProps<Element>) {
  // createElement takes a tag chosen at runtime without a cast, where JSX needs one.
  return createElement(as ?? 'p', { ...rest, className: textClasses(variant, className) });
}
