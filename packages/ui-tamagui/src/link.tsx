import { isWeb, styled, Text, type GetProps } from '@tamagui/core';

/** Always underlined, so a link never rests on colour alone. It takes the size of the text around it. */
const LinkFrame = styled(Text, {
  name: 'Link',
  render: 'a',
  role: 'link',
  fontFamily: 'body',
  color: { default: 'link', hover: 'text' },
  textDecorationLine: 'underline',
  borderRadius: 2,
  cursor: 'pointer',
  outlineColor: { 'focus-visible': 'focus' },
  outlineWidth: { 'focus-visible': 2 },
  outlineStyle: { 'focus-visible': 'solid' },
  outlineOffset: { 'focus-visible': 2 },
});

export interface LinkProps extends Omit<GetProps<typeof LinkFrame>, 'children' | 'target'> {
  /** Where the link goes. The web follows it. On native, also pass `onPress` and open it there. */
  href: string;
  /** For example `_blank`. Web only. */
  target?: string | undefined;
  /** For example `noreferrer`. Web only. */
  rel?: string | undefined;
  /** The link text. A string, so the same text reaches a screen reader on every platform. */
  children: string;
}

/**
 * A text link. On the web it is an anchor, so the browser follows the `href`. React Native has no
 * anchor and follows nothing, so a native app opens the destination in `onPress`.
 */
export function Link({ href, target, rel, children, ...rest }: LinkProps) {
  // Anchor attributes are DOM attributes, so they are spread, not typed. Native has none of them.
  const anchorAttributes: object = isWeb ? { href, target, rel } : {};
  return (
    <LinkFrame {...anchorAttributes} {...rest}>
      {children}
    </LinkFrame>
  );
}
