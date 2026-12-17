import { styled, Text } from '@tamagui/core';

/** Text a screen reader speaks and nobody sees. Web only: a native screen reader reads `aria-label`. */
export const VisuallyHidden = styled(Text, {
  name: 'VisuallyHidden',
  position: 'absolute',
  width: 1,
  height: 1,
  margin: -1,
  padding: 0,
  overflow: 'hidden',
  whiteSpace: 'nowrap',
  clipPath: 'inset(50%)',
});
