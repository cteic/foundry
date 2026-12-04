import { html, isWeb, styled, Text, View } from '@tamagui/core';

import {
  CHOICE_BOX_SIZE,
  ChoiceBoxSlot,
  choiceBoxStyle,
  choiceBoxVariants,
  ChoiceLabel,
  ChoiceMessages,
  ChoiceRow,
  useChoiceIds,
} from './choice-frame.js';
import { accessibleLabel } from './lib/field-text.js';
import { useControllableState } from './lib/use-controllable-state.js';

const CheckboxFrame = styled(View, { name: 'Checkbox', gap: 'xs' });

const checkboxBoxVariants = {
  ...choiceBoxVariants,
  isChecked: {
    true: { borderColor: 'primary', backgroundColor: 'primary' },
  },
} as const;

/** The browser's own checkbox, drawn by us. It stays the focus target and the form value. */
const WebCheckboxInput = styled(html.input, {
  name: 'CheckboxInput',
  ...choiceBoxStyle,
  appearance: 'none',
  borderRadius: 'sm',
  variants: checkboxBoxVariants,
});

const NativeCheckboxBox = styled(View, {
  name: 'CheckboxBox',
  ...choiceBoxStyle,
  borderRadius: 'sm',
  variants: checkboxBoxVariants,
});

/** Centres the tick over the box. Clicks pass through to the input underneath. */
const CheckMarkFrame = styled(View, {
  name: 'CheckMarkFrame',
  position: 'absolute',
  top: 0,
  left: 0,
  width: CHOICE_BOX_SIZE,
  height: CHOICE_BOX_SIZE,
  alignItems: 'center',
  justifyContent: 'center',
  pointerEvents: 'none',
});

const CheckMarkGlyph = styled(Text, {
  name: 'CheckMark',
  fontFamily: 'body',
  fontSize: 'md',
  fontWeight: '700',
  color: 'onPrimary',

  variants: {
    disabled: {
      true: { color: 'text' },
    },
  } as const,
});

interface CheckMarkProps {
  disabled: boolean;
}

/** The tick. A shape as well as a fill, so the state never rests on colour alone. */
function CheckMark({ disabled }: CheckMarkProps) {
  return (
    <CheckMarkFrame aria-hidden>
      <CheckMarkGlyph disabled={disabled}>✓</CheckMarkGlyph>
    </CheckMarkFrame>
  );
}

export interface CheckboxProps {
  label: string;
  /** Whether the box is ticked. Leave it undefined to let the checkbox keep its own state. */
  checked?: boolean | undefined;
  /** The starting state when `checked` is undefined. */
  defaultChecked?: boolean | undefined;
  onCheckedChange?: ((checked: boolean) => void) | undefined;
  hint?: string | undefined;
  error?: string | undefined;
  /** For a box the person must tick, such as agreeing to terms. */
  required?: boolean | undefined;
  /** The word shown after the label of a required checkbox. Pass a translation on a page not in English. */
  requiredText?: string | undefined;
  disabled?: boolean | undefined;
  id?: string | undefined;
  /** The form field name, on the web. */
  name?: string | undefined;
  /** The value a form submits when the box is ticked, on the web. */
  value?: string | undefined;
}

interface CheckboxControlProps {
  id: string;
  label: string;
  requiredText: string;
  checked: boolean;
  onToggle: (checked: boolean) => void;
  required: boolean;
  invalid: boolean;
  disabled: boolean;
  describedBy: string | undefined;
  name: string | undefined;
  value: string | undefined;
}

interface LabelTextProps {
  label: string;
  required: boolean;
  requiredText: string;
  disabled: boolean;
}

function LabelText({ label, required, requiredText, disabled }: LabelTextProps) {
  return (
    <ChoiceLabel disabled={disabled}>
      {label}
      {required && <Text aria-hidden>{` (${requiredText})`}</Text>}
    </ChoiceLabel>
  );
}

/** Drops keys whose value is undefined, for an element whose props do not accept undefined. */
function definedOnly(props: Readonly<Record<string, string | undefined>>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(props).filter((entry): entry is [string, string] => entry[1] !== undefined)
  );
}

/** The web control: a label element around a real checkbox, so a click on the text ticks it. */
function WebCheckboxControl({
  id,
  label,
  requiredText,
  checked,
  onToggle,
  required,
  invalid,
  disabled,
  describedBy,
  name,
  value,
}: CheckboxControlProps) {
  return (
    <ChoiceRow render="label" disabled={disabled}>
      <ChoiceBoxSlot>
        <WebCheckboxInput
          type="checkbox"
          id={id}
          checked={checked}
          required={required}
          aria-invalid={invalid}
          {...definedOnly({ name, value, 'aria-describedby': describedBy })}
          isChecked={checked}
          invalid={invalid}
          disabled={disabled}
          onChange={(event) => {
            const { target } = event;
            if (target instanceof HTMLInputElement) {
              onToggle(target.checked);
            }
          }}
        />
        {checked && <CheckMark disabled={disabled} />}
      </ChoiceBoxSlot>
      <LabelText
        label={label}
        required={required}
        requiredText={requiredText}
        disabled={disabled}
      />
    </ChoiceRow>
  );
}

/** The native control: the whole row is one pressable checkbox, named by its label. */
function NativeCheckboxControl({
  id,
  label,
  requiredText,
  checked,
  onToggle,
  required,
  invalid,
  disabled,
  describedBy,
}: CheckboxControlProps) {
  return (
    <ChoiceRow
      id={id}
      role="checkbox"
      aria-checked={checked}
      aria-label={accessibleLabel(label, required, requiredText)}
      aria-required={required}
      aria-invalid={invalid}
      aria-disabled={disabled}
      aria-describedby={describedBy}
      disabled={disabled}
      onPress={() => {
        if (!disabled) {
          onToggle(!checked);
        }
      }}
    >
      <NativeCheckboxBox isChecked={checked} invalid={invalid} disabled={disabled}>
        {checked && <CheckMark disabled={disabled} />}
      </NativeCheckboxBox>
      <LabelText
        label={label}
        required={required}
        requiredText={requiredText}
        disabled={disabled}
      />
    </ChoiceRow>
  );
}

/**
 * A box the person ticks, with its label beside it and an optional hint and error below. The web
 * renders a real checkbox input, so forms, the keyboard and screen readers work as usual. Native
 * renders a pressable with the checkbox role.
 */
export function Checkbox({
  label,
  checked,
  defaultChecked = false,
  onCheckedChange,
  hint,
  error,
  required = false,
  requiredText = 'required',
  disabled = false,
  id,
  name,
  value,
}: CheckboxProps) {
  const ids = useChoiceIds(id, hint, error);
  const [isChecked, setIsChecked] = useControllableState(checked, defaultChecked, onCheckedChange);
  const Control = isWeb ? WebCheckboxControl : NativeCheckboxControl;

  return (
    <CheckboxFrame>
      <Control
        id={ids.controlId}
        label={label}
        requiredText={requiredText}
        checked={isChecked}
        onToggle={setIsChecked}
        required={required}
        invalid={ids.invalid}
        disabled={disabled}
        describedBy={ids.describedBy}
        name={name}
        value={value}
      />
      <ChoiceMessages ids={ids} hint={hint} error={error} />
    </CheckboxFrame>
  );
}
