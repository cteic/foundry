import { styled, Text, View, type GetProps } from '@tamagui/core';

import { disabledOutline } from './field-frame.js';
import { pressScale, transitionFor } from './motion.js';

const ButtonFrame = styled(View, {
  name: 'Button',
  render: 'button',
  role: 'button',
  group: 'button',
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'center',
  borderRadius: 'md',
  borderWidth: 1,
  borderColor: 'transparent',
  cursor: 'pointer',
  userSelect: 'none',
  transition: transitionFor(['transform'], 'press'),
  scale: { default: 1, press: pressScale, 'reduceMotion:press': 1 },
  outlineColor: { 'focus-visible': 'focus' },
  outlineWidth: { 'focus-visible': 2 },
  outlineStyle: { 'focus-visible': 'solid' },
  outlineOffset: { 'focus-visible': 2 },

  variants: {
    variant: {
      primary: { backgroundColor: { default: 'primary', hover: 'primaryHover' } },
      secondary: {
        backgroundColor: { default: 'secondary', hover: 'secondaryHover' },
        borderColor: 'borderStrong',
      },
      ghost: { backgroundColor: { default: 'transparent', hover: 'secondary' } },
      quiet: { backgroundColor: 'transparent' },
      danger: { backgroundColor: { default: 'danger', hover: 'dangerHover' } },
    },
    size: {
      sm: { minHeight: 'controlSm', paddingHorizontal: 'sm' },
      md: { minHeight: 'controlMd', paddingHorizontal: 'md' },
    },
    disabled: {
      // Every disabled button loses its fill and gets a dashed outline. Fading alone is not a
      // clear enough sign, and the shape reads the same in every variant and theme.
      true: {
        backgroundColor: { default: 'neutralBg', hover: 'neutralBg' },
        ...disabledOutline,
        cursor: 'not-allowed',
        scale: 1,
      },
    },
  } as const,
});

const ButtonLabel = styled(Text, {
  name: 'ButtonLabel',
  fontFamily: 'body',
  fontWeight: '600',

  variants: {
    variant: {
      primary: { color: 'onPrimary' },
      secondary: { color: 'onSecondary' },
      ghost: { color: 'text' },
      quiet: { color: { default: 'textMuted', 'group-hover/button': 'text' } },
      danger: { color: 'onDanger' },
    },
    size: {
      sm: { fontSize: 'sm' },
      md: { fontSize: 'md' },
    },
    disabled: {
      true: { color: { default: 'textMuted', 'group-hover/button': 'textMuted' } },
    },
  } as const,
});

/**
 * On the web a button inside a form submits it unless told otherwise. Native has no such attribute
 * and ignores it.
 */
const webButtonAttributes: object = { type: 'button' };

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'quiet' | 'danger';
export type ButtonSize = 'sm' | 'md';

type ButtonFrameProps = GetProps<typeof ButtonFrame>;

export interface ButtonProps extends Omit<
  ButtonFrameProps,
  'variant' | 'size' | 'disabled' | 'children'
> {
  variant?: ButtonVariant | undefined;
  size?: ButtonSize | undefined;
  disabled?: boolean | undefined;
  /** The label. A string, so the same text reaches a screen reader on every platform. */
  children: string;
}

export function Button({
  variant = 'primary',
  size = 'md',
  disabled = false,
  children,
  ...rest
}: ButtonProps) {
  return (
    <ButtonFrame
      {...webButtonAttributes}
      variant={variant}
      size={size}
      disabled={disabled}
      aria-disabled={disabled}
      {...rest}
    >
      <ButtonLabel variant={variant} size={size} disabled={disabled}>
        {children}
      </ButtonLabel>
    </ButtonFrame>
  );
}
