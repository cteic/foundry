// Compiled by `pnpm typecheck` under the strict React preset, with exactOptionalPropertyTypes on.
// Every optional prop of the later primitives must accept an explicit undefined, as in ui-props.tsx.
import { Disclosure, Heading, Notice, Skeleton, Spinner, Text } from '@cteic/ui';

import type { PassThroughProps } from './ui-props.js';

export function TypographyPassThrough({ text, flag }: PassThroughProps) {
  return (
    <>
      <Heading level={2} size={undefined} isFocusTarget={flag}>
        Balance
      </Heading>
      <Text variant={undefined}>Updated a minute ago.</Text>
      <Text as="span" variant={undefined}>
        {text}
      </Text>
    </>
  );
}

export function FeedbackPassThrough({ text, flag }: PassThroughProps) {
  return (
    <Notice
      tone={undefined}
      title={text}
      headingLevel={undefined}
      actions={undefined}
      toneLabel={text}
      isLive={flag}
    >
      Synced.
    </Notice>
  );
}

export function LoadingPassThrough({ text }: PassThroughProps) {
  return (
    <>
      <Spinner label={text} size={undefined} />
      <Skeleton width={text} height={undefined} />
    </>
  );
}

export function DisclosurePassThrough({ flag }: PassThroughProps) {
  return (
    <Disclosure
      summary="Details"
      isInitiallyOpen={flag}
      isOpen={undefined}
      onOpenChange={undefined}
    >
      Raw error
    </Disclosure>
  );
}
