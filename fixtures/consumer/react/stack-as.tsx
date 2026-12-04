// Compiled by `pnpm typecheck`. Stack's `as` prop must type the props, events and ref of the
// element it renders, with no cast in the consumer.
import { useRef } from 'react';

import { Stack } from '@cteic/ui';

export function StackAs() {
  const listRef = useRef<HTMLUListElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  return (
    <>
      <Stack as="ul" gap="sm" ref={listRef}>
        <li>One</li>
      </Stack>
      <Stack
        as="form"
        ref={formRef}
        onSubmit={(event) => {
          event.currentTarget.reset();
        }}
      />
      <Stack as="dl" direction={undefined}>
        <dt>Fee</dt>
        <dd>120 sats</dd>
      </Stack>
      <Stack as={undefined} />
      {/* @ts-expect-error A specialised Stack must render the element its ref expects. */}
      <Stack<'form'> ref={formRef} />
      {/* @ts-expect-error A div has no href. */}
      <Stack href="/outputs" />
      {/* @ts-expect-error Stack renders layout elements only. */}
      <Stack as="video" />
    </>
  );
}
