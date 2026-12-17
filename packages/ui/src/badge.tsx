import { styled, Text, type GetProps } from '@tamagui/core';

export const BadgeFrame = styled(Text, {
  name: 'Badge',
  alignSelf: 'flex-start',
  fontFamily: 'body',
  fontSize: 'sm',
  fontWeight: '600',
  paddingHorizontal: 'sm',
  paddingVertical: 'xs',
  borderRadius: 'full',
  // An invisible border shows in forced-colours mode, where the background does not.
  borderWidth: 1,
  borderColor: 'transparent',
  overflow: 'hidden',

  variants: {
    tone: {
      neutral: { backgroundColor: 'neutralBg', color: 'neutralText' },
      success: { backgroundColor: 'successBg', color: 'successText' },
      warning: { backgroundColor: 'warningBg', color: 'warningText' },
      danger: { backgroundColor: 'dangerBg', color: 'dangerText' },
      info: { backgroundColor: 'infoBg', color: 'infoText' },
    },
  } as const,
});

export type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info';

export interface BadgeProps extends Omit<GetProps<typeof BadgeFrame>, 'tone' | 'children'> {
  tone?: BadgeTone | undefined;
  /** The status in words. The colour only supports it. */
  children: string;
}

export function Badge({ tone = 'neutral', ...rest }: BadgeProps) {
  return <BadgeFrame tone={tone} {...rest} />;
}
