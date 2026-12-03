import { styled, Text, useMedia, View } from '@tamagui/core';
import { useId } from 'react';

import { Hint } from './field-frame.js';
import { isPresent } from './lib/field-text.js';
import { useControllableState } from './lib/use-controllable-state.js';
import { transitionFor } from './motion.js';

const SwitchField = styled(View, { name: 'SwitchField', gap: 'xs' });

/** The whole row is one button, so the label and the track are a single 44px target. */
const SwitchFrame = styled(View, {
  name: 'Switch',
  render: 'button',
  role: 'switch',
  flexDirection: 'row',
  alignItems: 'center',
  gap: 'md',
  minHeight: 'controlMd',
  padding: 0,
  borderWidth: 0,
  borderRadius: 'sm',
  backgroundColor: 'transparent',
  cursor: 'pointer',
  userSelect: 'none',
  outlineColor: { 'focus-visible': 'focus' },
  outlineWidth: { 'focus-visible': 2 },
  outlineStyle: { 'focus-visible': 'solid' },
  outlineOffset: { 'focus-visible': 2 },

  variants: {
    disabled: {
      true: { cursor: 'not-allowed' },
    },
  } as const,
});

const SwitchLabel = styled(Text, {
  name: 'SwitchLabel',
  fontFamily: 'body',
  fontSize: 'md',
  color: 'text',
  textAlign: 'left',
  flexShrink: 1,

  variants: {
    disabled: {
      true: { color: 'textMuted' },
    },
  } as const,
});

const TRACK_WIDTH = 44;
const TRACK_HEIGHT = 24;
const TRACK_BORDER = 2;
const THUMB_SIZE = 16;
const THUMB_INSET = (TRACK_HEIGHT - 2 * TRACK_BORDER - THUMB_SIZE) / 2;
/** How far the thumb slides: the inner width less the thumb and its inset on both sides. */
const THUMB_TRAVEL = TRACK_WIDTH - 2 * TRACK_BORDER - THUMB_SIZE - 2 * THUMB_INSET;

/** Order matters: `disabled` comes last so it wins over `isChecked`. */
const SwitchTrack = styled(View, {
  name: 'SwitchTrack',
  position: 'relative',
  width: TRACK_WIDTH,
  height: TRACK_HEIGHT,
  flexShrink: 0,
  borderRadius: 'full',
  borderWidth: TRACK_BORDER,
  borderColor: 'borderStrong',
  backgroundColor: 'bg',

  variants: {
    isChecked: {
      true: { borderColor: 'primary', backgroundColor: 'primary' },
    },
    disabled: {
      true: { borderStyle: 'dashed', borderColor: 'borderStrong', backgroundColor: 'neutralBg' },
    },
  } as const,
});

/** The thumb's place, left or right, shows the state without relying on colour. */
const SwitchThumb = styled(View, {
  name: 'SwitchThumb',
  position: 'absolute',
  top: THUMB_INSET,
  left: THUMB_INSET,
  width: THUMB_SIZE,
  height: THUMB_SIZE,
  borderRadius: 'full',
  backgroundColor: 'borderStrong',

  variants: {
    isChecked: {
      true: { backgroundColor: 'onPrimary' },
    },
    disabled: {
      true: { backgroundColor: 'textMuted' },
    },
  } as const,
});

/**
 * On the web a button inside a form submits it unless told otherwise. Native has no such attribute
 * and ignores it.
 */
const webButtonAttributes: object = { type: 'button' };

export interface SwitchProps {
  label: string;
  /** Whether the switch is on. Leave it undefined to let the switch keep its own state. */
  checked?: boolean | undefined;
  /** The starting state when `checked` is undefined. */
  defaultChecked?: boolean | undefined;
  onCheckedChange?: ((checked: boolean) => void) | undefined;
  hint?: string | undefined;
  disabled?: boolean | undefined;
  id?: string | undefined;
}

/** The thumb slides with a transform only, and jumps without motion for a reader who asks for less. */
function useThumbTransition(): string | null {
  const media = useMedia();
  return media.reduceMotion ? null : transitionFor(['transform'], 'press');
}

/**
 * An on and off setting that takes effect at once. It renders a button with the switch role, so
 * every platform announces it as a switch, on or off. Space and Enter toggle it on the web.
 */
export function Switch({
  label,
  checked,
  defaultChecked = false,
  onCheckedChange,
  hint,
  disabled = false,
  id,
}: SwitchProps) {
  const generatedId = useId();
  const switchId = id ?? generatedId;
  const hintId = `${switchId}-hint`;
  const [isChecked, setIsChecked] = useControllableState(checked, defaultChecked, onCheckedChange);
  const thumbTransition = useThumbTransition();

  return (
    <SwitchField>
      <SwitchFrame
        {...webButtonAttributes}
        id={switchId}
        aria-checked={isChecked}
        aria-label={label}
        aria-describedby={isPresent(hint) ? hintId : undefined}
        aria-disabled={disabled}
        disabled={disabled}
        onPress={() => {
          if (!disabled) {
            setIsChecked(!isChecked);
          }
        }}
      >
        <SwitchLabel disabled={disabled}>{label}</SwitchLabel>
        <SwitchTrack aria-hidden isChecked={isChecked} disabled={disabled}>
          <SwitchThumb
            isChecked={isChecked}
            disabled={disabled}
            x={isChecked ? THUMB_TRAVEL : 0}
            transition={thumbTransition}
          />
        </SwitchTrack>
      </SwitchFrame>
      <Hint id={hintId} text={hint} />
    </SwitchField>
  );
}
