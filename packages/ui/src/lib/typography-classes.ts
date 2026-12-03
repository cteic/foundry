import { joinDefined } from './join-defined.js';

export type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;
export type HeadingSize = 'display' | 'title' | 'section' | 'label';
export type TextVariant = 'body' | 'lede' | 'muted' | 'small' | 'mono';

const DEFAULT_HEADING_SIZES: Record<HeadingLevel, HeadingSize> = {
  1: 'display',
  2: 'title',
  3: 'section',
  4: 'label',
  5: 'label',
  6: 'label',
};

/** The size a heading takes when the caller does not choose one: smaller as the level goes down. */
export function defaultHeadingSize(level: HeadingLevel): HeadingSize {
  return DEFAULT_HEADING_SIZES[level];
}

export function headingClasses(size: HeadingSize, className?: string) {
  return joinDefined(['cteic-heading', `cteic-heading--${size}`, className]);
}

export function textClasses(variant: TextVariant, className?: string) {
  return joinDefined(['cteic-text', `cteic-text--${variant}`, className]);
}
