import { isWeb, styled, View, type GetProps } from '@tamagui/core';

const StackFrame = styled(View, {
  name: 'Stack',

  variants: {
    direction: {
      vertical: { flexDirection: 'column' },
      horizontal: { flexDirection: 'row' },
    },
    gap: {
      none: { gap: 0 },
      xs: { gap: 'xs' },
      sm: { gap: 'sm' },
      md: { gap: 'md' },
      lg: { gap: 'lg' },
      xl: { gap: 'xl' },
    },
    align: {
      start: { alignItems: 'flex-start' },
      center: { alignItems: 'center' },
      end: { alignItems: 'flex-end' },
      stretch: { alignItems: 'stretch' },
      baseline: { alignItems: 'baseline' },
    },
    shouldWrap: {
      true: { flexWrap: 'wrap' },
    },
  } as const,
});

export type StackDirection = 'vertical' | 'horizontal';
export type StackGap = 'none' | 'xs' | 'sm' | 'md' | 'lg' | 'xl';
export type StackAlign = 'start' | 'center' | 'end' | 'stretch' | 'baseline';
export type StackElement =
  'div' | 'ul' | 'ol' | 'section' | 'nav' | 'aside' | 'header' | 'footer' | 'main' | 'form';

/** The role a native screen reader needs, where the web gets it from the element. */
const ELEMENT_ROLES = {
  div: undefined,
  ul: 'list',
  ol: 'list',
  section: undefined,
  nav: 'navigation',
  aside: 'complementary',
  header: 'banner',
  footer: 'contentinfo',
  main: 'main',
  form: 'form',
} as const;

type StackFrameProps = GetProps<typeof StackFrame>;

export interface StackProps extends Omit<
  StackFrameProps,
  'direction' | 'gap' | 'align' | 'shouldWrap'
> {
  /** The element to render on the web, and the role it has everywhere. Defaults to `div`. */
  as?: StackElement | undefined;
  direction?: StackDirection | undefined;
  gap?: StackGap | undefined;
  align?: StackAlign | undefined;
  shouldWrap?: boolean | undefined;
}

export function Stack({
  as = 'div',
  direction = 'vertical',
  gap = 'md',
  align = 'stretch',
  shouldWrap = false,
  ...rest
}: StackProps) {
  const role = isWeb ? undefined : ELEMENT_ROLES[as];
  return (
    <StackFrame
      render={as}
      {...(role === undefined ? {} : { role })}
      direction={direction}
      gap={gap}
      align={align}
      shouldWrap={shouldWrap}
      {...rest}
    />
  );
}

/** One item of a `Stack` rendered as a list. */
export const StackItem = styled(View, { name: 'StackItem', render: 'li', role: 'listitem' });
