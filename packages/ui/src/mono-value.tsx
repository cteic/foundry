import { isWeb, styled, Text, type GetProps } from '@tamagui/core';

import { truncateMiddle } from './lib/truncate-middle.js';
import { VisuallyHidden } from './visually-hidden.js';

const MonoText = styled(Text, {
  name: 'MonoValue',
  fontFamily: 'mono',
  fontSize: 'sm',
  color: 'text',
});

const DEFAULT_HEAD = 6;
const DEFAULT_TAIL = 4;

export interface MonoValueProps extends Omit<GetProps<typeof MonoText>, 'children'> {
  /** The full value, such as a hash, an address or an ID. */
  value: string;
  /** Characters kept at the start. */
  head?: number | undefined;
  /** Characters kept at the end. */
  tail?: number | undefined;
}

/**
 * A long value shortened in the middle. A screen reader always gets the full value. Pair it with
 * a copy button, so a sighted reader can get the full value as well.
 */
export function MonoValue({
  value,
  head = DEFAULT_HEAD,
  tail = DEFAULT_TAIL,
  ...rest
}: MonoValueProps) {
  const shortened = truncateMiddle(value, { head, tail });
  if (shortened === value) {
    return <MonoText {...rest}>{value}</MonoText>;
  }
  if (!isWeb) {
    return (
      <MonoText aria-label={value} {...rest}>
        {shortened}
      </MonoText>
    );
  }
  // A tooltip for mouse users. `title` is a DOM attribute, so it is spread, not typed.
  const tooltip: object = { title: value };
  return (
    <MonoText {...tooltip} {...rest}>
      <Text aria-hidden>{shortened}</Text>
      <VisuallyHidden>{value}</VisuallyHidden>
    </MonoText>
  );
}
