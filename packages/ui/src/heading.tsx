import type { ComponentPropsWithRef } from 'react';

import {
  defaultHeadingSize,
  headingClasses,
  type HeadingLevel,
  type HeadingSize,
} from './lib/typography-classes.js';

export type { HeadingLevel, HeadingSize } from './lib/typography-classes.js';

const HEADING_TAGS: Record<HeadingLevel, 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6'> = {
  1: 'h1',
  2: 'h2',
  3: 'h3',
  4: 'h4',
  5: 'h5',
  6: 'h6',
};

export interface HeadingProps extends ComponentPropsWithRef<'h1'> {
  /** The place in the page outline: renders `h1` to `h6`. */
  level: HeadingLevel;
  /** The look, chosen apart from the level. Defaults to a size that falls with the level. */
  size?: HeadingSize | undefined;
  /**
   * Lets a script move focus to the heading, for example after a route change, without adding it
   * to the tab order. Sets `tabIndex={-1}`.
   */
  isFocusTarget?: boolean | undefined;
}

/** A heading whose visual size is chosen apart from its level in the outline. */
export function Heading({
  level,
  size = defaultHeadingSize(level),
  isFocusTarget = false,
  tabIndex,
  className,
  ...rest
}: HeadingProps) {
  const Tag = HEADING_TAGS[level];
  const focusIndex = isFocusTarget ? -1 : undefined;
  return (
    <Tag className={headingClasses(size, className)} tabIndex={tabIndex ?? focusIndex} {...rest} />
  );
}
