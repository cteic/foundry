import { styled, Text, View, type GetProps } from '@tamagui/core';
import { useId, type ReactNode } from 'react';

export const CardFrame = styled(View, {
  name: 'Card',
  backgroundColor: 'surface',
  borderWidth: 1,
  borderColor: 'border',
  borderRadius: 'md',
  padding: 'lg',
  gap: 'md',
});

export const CardTitle = styled(Text, {
  name: 'CardTitle',
  role: 'heading',
  fontFamily: 'body',
  fontSize: 'lg',
  fontWeight: '600',
  color: 'text',
});

export type CardHeadingLevel = 2 | 3 | 4 | 5 | 6;

const HEADING_TAGS = { 2: 'h2', 3: 'h3', 4: 'h4', 5: 'h5', 6: 'h6' } as const;

export interface CardProps extends Omit<GetProps<typeof CardFrame>, 'children'> {
  /** A heading for the card. With one, the card is a region named after it. */
  title?: string | undefined;
  /** The heading level that fits the page outline. */
  headingLevel?: CardHeadingLevel | undefined;
  children?: ReactNode;
}

export function Card({ title, headingLevel = 2, children, ...rest }: CardProps) {
  const titleId = useId();
  if (title === undefined) {
    return <CardFrame {...rest}>{children}</CardFrame>;
  }
  return (
    <CardFrame render="section" role="region" aria-labelledby={titleId} {...rest}>
      <CardTitle id={titleId} render={HEADING_TAGS[headingLevel]} aria-level={headingLevel}>
        {title}
      </CardTitle>
      {children}
    </CardFrame>
  );
}
