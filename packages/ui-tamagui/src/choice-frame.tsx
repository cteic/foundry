import { styled, Text, View } from '@tamagui/core';
import { useId } from 'react';

import { ErrorMessage, Hint } from './field-frame.js';
import { isPresent, joinIds } from './lib/field-text.js';

/**
 * The parts a checkbox and a radio share: a row at least 44px tall that holds the box and its
 * label, so the whole row is the touch target.
 */
export const ChoiceRow = styled(View, {
  name: 'ChoiceRow',
  flexDirection: 'row',
  alignItems: 'center',
  gap: 'sm',
  minHeight: 'controlMd',
  cursor: 'pointer',
  userSelect: 'none',

  variants: {
    disabled: {
      true: { cursor: 'not-allowed' },
    },
  } as const,
});

export const ChoiceLabel = styled(Text, {
  name: 'ChoiceLabel',
  fontFamily: 'body',
  fontSize: 'md',
  color: 'text',
  flexShrink: 1,

  variants: {
    disabled: {
      true: { color: 'textMuted' },
    },
  } as const,
});

/** The size of the visible box. The row around it gives the 44px target. */
export const CHOICE_BOX_SIZE = 24;

/** The box's look on both platforms. A web input and a native view each spread it. */
export const choiceBoxStyle = {
  width: CHOICE_BOX_SIZE,
  height: CHOICE_BOX_SIZE,
  flexShrink: 0,
  margin: 0,
  alignItems: 'center',
  justifyContent: 'center',
  borderWidth: 2,
  borderColor: 'borderStrong',
  backgroundColor: 'bg',
  cursor: 'pointer',
  outlineColor: { 'focus-visible': 'focus' },
  outlineWidth: { 'focus-visible': 2 },
  outlineStyle: { 'focus-visible': 'solid' },
  outlineOffset: { 'focus-visible': 2 },
} as const;

/** Pass `disabled` after `isChecked` and `invalid`: the last variant prop wins. */
export const choiceBoxVariants = {
  isChecked: {
    true: { borderColor: 'primary' },
  },
  invalid: {
    // A thicker border as well as a new colour, so the state does not rest on colour alone.
    true: { borderColor: 'danger', borderWidth: 3 },
  },
  disabled: {
    true: {
      cursor: 'not-allowed',
      borderStyle: 'dashed',
      borderColor: 'borderStrong',
      backgroundColor: 'neutralBg',
    },
  },
} as const;

/** Holds the box and the mark drawn over it. */
export const ChoiceBoxSlot = styled(View, {
  name: 'ChoiceBoxSlot',
  position: 'relative',
  width: CHOICE_BOX_SIZE,
  height: CHOICE_BOX_SIZE,
  flexShrink: 0,
});

/** Hints and errors line up with the label text, past the box and the gap. */
const ChoiceMessageFrame = styled(View, {
  name: 'ChoiceMessages',
  gap: 'xs',
  paddingLeft: 'xl',
});

/** The ids that tie a control to its hint and error, and the description that joins them. */
export interface ChoiceIds {
  controlId: string;
  hintId: string;
  errorId: string;
  describedBy: string | undefined;
  invalid: boolean;
}

export function useChoiceIds(
  id: string | undefined,
  hint: string | undefined,
  error: string | undefined
): ChoiceIds {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const hintId = `${controlId}-hint`;
  const errorId = `${controlId}-error`;
  return {
    controlId,
    hintId,
    errorId,
    describedBy: joinIds([isPresent(hint) && hintId, isPresent(error) && errorId]),
    invalid: isPresent(error),
  };
}

export interface ChoiceMessagesProps {
  ids: ChoiceIds;
  hint: string | undefined;
  error: string | undefined;
}

/** The hint and error under a choice, or nothing when it has neither. */
export function ChoiceMessages({ ids, hint, error }: ChoiceMessagesProps) {
  if (!isPresent(hint) && !isPresent(error)) {
    return null;
  }
  return (
    <ChoiceMessageFrame>
      <Hint id={ids.hintId} text={hint} />
      <ErrorMessage id={ids.errorId} text={error} />
    </ChoiceMessageFrame>
  );
}
