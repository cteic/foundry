// Compiled by `pnpm typecheck` under the strict React preset, with exactOptionalPropertyTypes on.
// Every optional prop of the later primitives must accept an explicit undefined, as in ui-props.tsx.
import {
  DefinitionList,
  Dialog,
  Disclosure,
  Fact,
  Heading,
  Notice,
  RangeField,
  SecretField,
  SecretValue,
  SegmentedControl,
  Skeleton,
  Spinner,
  Text,
  useAnnouncer,
  type Announce,
} from '@cteic/ui';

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

export function DialogPassThrough({ text, flag }: PassThroughProps) {
  return (
    <Dialog
      isOpen={flag === true}
      title="Delete?"
      onClose={() => undefined}
      description={text}
      actions={undefined}
      initialFocusRef={undefined}
      shouldCloseOnBackdropClick={flag}
      presentation={undefined}
    >
      {text}
    </Dialog>
  );
}

export function SecretPassThrough({ text, count, flag }: PassThroughProps) {
  return (
    <>
      <SecretField label="Password" hint={text} error={text} revealLabel={text} />
      <SecretValue
        label="API key"
        value="sk_test_1234"
        visibleTail={count}
        hiddenLabel={text}
        revealLabel={text}
        copyLabel={text}
        isCopyable={flag}
        copy={undefined}
        onCopied={undefined}
        onCopyError={undefined}
      />
    </>
  );
}

export function ChoicePassThrough({ text, count, flag }: PassThroughProps) {
  return (
    <>
      <SegmentedControl
        label="Theme"
        hint={text}
        error={text}
        options={[{ value: 'light', label: 'Light', isDisabled: flag }]}
        value="light"
        onChange={(theme: 'light') => theme}
        name={text}
        isLabelHidden={flag}
        size={undefined}
      />
      <RangeField
        label="Cap"
        hint={text}
        error={text}
        min={0}
        max={10}
        step={count}
        value={5}
        onChange={() => undefined}
        formatValue={undefined}
      />
    </>
  );
}

export function FactsPassThrough({ text, flag }: PassThroughProps) {
  return (
    <DefinitionList>
      <Fact term="Amount" detail={text} isMono={flag}>
        250,000 sats
      </Fact>
    </DefinitionList>
  );
}

export function useOptionalAnnouncer(): Announce | undefined {
  return useAnnouncer();
}
