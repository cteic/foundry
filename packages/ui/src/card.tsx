import type { ComponentPropsWithRef } from 'react';

import { joinDefined } from './lib/join-defined.js';

export type CardHeadingLevel = 2 | 3 | 4 | 5 | 6;

const HEADING_TAGS: Record<CardHeadingLevel, 'h2' | 'h3' | 'h4' | 'h5' | 'h6'> = {
  2: 'h2',
  3: 'h3',
  4: 'h4',
  5: 'h5',
  6: 'h6',
};

export interface CardProps extends Omit<ComponentPropsWithRef<'section'>, 'title'> {
  title?: string | undefined;
  headingLevel?: CardHeadingLevel | undefined;
}

export function Card({ title, headingLevel = 2, className, children, ...rest }: CardProps) {
  const classes = joinDefined(['cteic-card', className]);
  if (title === undefined) {
    return (
      <section className={classes} {...rest}>
        {children}
      </section>
    );
  }
  const Heading = HEADING_TAGS[headingLevel];
  return (
    <section className={classes} aria-label={title} {...rest}>
      <Heading className="cteic-card__title">{title}</Heading>
      {children}
    </section>
  );
}
