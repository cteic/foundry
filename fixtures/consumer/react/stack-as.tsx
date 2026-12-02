// Compiled by `pnpm typecheck`. Stack's `as` prop must type the props, events and ref of the
// element it renders, with no cast in the consumer.
import { useRef } from 'react';

import { Stack } from '@cteic/ui';

export function StackAs() {
  const listRef = useRef<HTMLUListElement>(null);
  return (
    <>
      <Stack as="ul" gap="sm" ref={listRef}>
        <li>One</li>
      </Stack>
      <Stack
        as="form"
        onSubmit={(event) => {
          event.currentTarget.reset();
        }}
      />
      <Stack as="dl" direction={undefined}>
        <dt>Fee</dt>
        <dd>120 sats</dd>
      </Stack>
      {/* @ts-expect-error A div has no href. */}
      <Stack href="/outputs" />
      {/* @ts-expect-error Stack renders layout elements only. */}
      <Stack as="video" />
    </>
  );
}
