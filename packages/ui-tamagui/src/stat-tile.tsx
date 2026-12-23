import { isWeb, styled, Text, View, type GetProps } from '@tamagui/core';

const StatFrame = styled(View, { name: 'StatTile', render: 'dl', gap: 'xs', margin: 0 });

const StatLabel = styled(Text, {
  name: 'StatTileLabel',
  render: 'dt',
  fontFamily: 'body',
  fontSize: 'sm',
  color: 'textMuted',
});

const StatValue = styled(Text, {
  name: 'StatTileValue',
  render: 'dd',
  margin: 0,
  fontFamily: 'body',
  fontSize: '3xl',
  fontWeight: '700',
  color: 'text',
});

const StatHint = styled(Text, {
  name: 'StatTileHint',
  render: 'dd',
  margin: 0,
  fontFamily: 'body',
  fontSize: 'sm',
  color: 'textMuted',
});

export interface StatTileProps extends Omit<GetProps<typeof StatFrame>, 'children'> {
  /** What the figure measures, such as "Balance". */
  label: string;
  /** The figure, ready to show: format it before you pass it. */
  value: string;
  /** A short note under the figure, such as "Updated 2 minutes ago". */
  hint?: string | undefined;
}

/**
 * A label, a large figure and an optional hint. On the web it is a description list, so a screen
 * reader reads the label and the figure as one pair. Native has no such list, so the tile is one
 * element there and a screen reader reads its three texts together.
 */
export function StatTile({ label, value, hint, ...rest }: StatTileProps) {
  // `accessible` is a React Native prop, so it is spread, not typed.
  const nativeGrouping: object = isWeb ? {} : { accessible: true };
  return (
    <StatFrame {...nativeGrouping} {...rest}>
      <StatLabel>{label}</StatLabel>
      <StatValue>{value}</StatValue>
      {hint === undefined ? null : <StatHint>{hint}</StatHint>}
    </StatFrame>
  );
}
