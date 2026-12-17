import { html, isWeb, styled, Text, View } from '@tamagui/core';
import { createContext, use, useId, type ReactNode } from 'react';

import {
  CHOICE_BOX_SIZE,
  ChoiceBoxSlot,
  choiceBoxStyle,
  choiceBoxVariants,
  ChoiceLabel,
  ChoiceRow,
  useChoiceIds,
  type ChoiceIds,
} from './choice-frame.js';
import { ErrorMessage, Hint } from './field-frame.js';
import { accessibleLabel } from './lib/field-text.js';
import { useControllableState } from './lib/use-controllable-state.js';

const groupStyle = {
  gap: 'xs',
  margin: 0,
  padding: 0,
  borderWidth: 0,
  minWidth: 0,
} as const;

/** A fieldset on the web, so the legend names the group for every screen reader. */
const WebGroupFrame = styled(html.fieldset, { name: 'RadioGroup', ...groupStyle });

const NativeGroupFrame = styled(View, { name: 'RadioGroup', ...groupStyle });

const GroupLabel = styled(Text, {
  name: 'RadioGroupLabel',
  fontFamily: 'body',
  fontSize: 'md',
  fontWeight: '600',
  color: 'text',
  padding: 0,
});

const radioBoxStyle = { ...choiceBoxStyle, borderRadius: 'full' } as const;

/** The browser's own radio, drawn by us. It stays the focus target and the form value. */
const WebRadioInput = styled(html.input, {
  name: 'RadioInput',
  ...radioBoxStyle,
  appearance: 'none',
  variants: choiceBoxVariants,
});

const NativeRadioBox = styled(View, {
  name: 'RadioBox',
  ...radioBoxStyle,
  variants: choiceBoxVariants,
});

const DOT_SIZE = 12;

/** The dot in a chosen radio. A shape as well as a colour, so the state never rests on colour alone. */
const RadioDot = styled(View, {
  name: 'RadioDot',
  position: 'absolute',
  top: (CHOICE_BOX_SIZE - DOT_SIZE) / 2,
  left: (CHOICE_BOX_SIZE - DOT_SIZE) / 2,
  width: DOT_SIZE,
  height: DOT_SIZE,
  borderRadius: 'full',
  backgroundColor: 'primary',
  pointerEvents: 'none',

  variants: {
    disabled: {
      true: { backgroundColor: 'text' },
    },
  } as const,
});

interface RadioGroupContextValue {
  name: string;
  value: string | undefined;
  select: (value: string) => void;
  required: boolean;
  invalid: boolean;
  disabled: boolean;
}

const RadioGroupContext = createContext<RadioGroupContextValue | undefined>(undefined);

function useRadioGroup(): RadioGroupContextValue {
  const group = use(RadioGroupContext);
  if (group === undefined) {
    throw new Error('RadioGroupItem must be inside a RadioGroup');
  }
  return group;
}

export interface RadioGroupProps {
  /** Names the group. The web shows it as the fieldset legend. */
  label: string;
  /** The chosen value. Leave it undefined to let the group keep its own state. */
  value?: string | undefined;
  /** The starting choice when `value` is undefined. */
  defaultValue?: string | undefined;
  onValueChange?: ((value: string) => void) | undefined;
  hint?: string | undefined;
  error?: string | undefined;
  required?: boolean | undefined;
  /** The word shown after the label of a required group. Pass a translation on a page not in English. */
  requiredText?: string | undefined;
  disabled?: boolean | undefined;
  id?: string | undefined;
  /** The form field name, on the web. Every radio in the group shares it. */
  name?: string | undefined;
  /** `RadioGroupItem` elements. */
  children: ReactNode;
}

interface GroupFrameProps {
  ids: ChoiceIds;
  label: string;
  hint: string | undefined;
  error: string | undefined;
  required: boolean;
  requiredText: string;
  disabled: boolean;
  children: ReactNode;
}

interface GroupContentProps extends GroupFrameProps {
  /** Renders the label as the fieldset legend, on the web. */
  isLegend: boolean;
}

function GroupContent({
  ids,
  label,
  hint,
  error,
  required,
  requiredText,
  isLegend,
  children,
}: GroupContentProps) {
  return (
    <>
      <GroupLabel {...(isLegend ? { render: 'legend' } : {})}>
        {label}
        {required && <Text aria-hidden>{` (${requiredText})`}</Text>}
      </GroupLabel>
      <Hint id={ids.hintId} text={hint} />
      {children}
      <ErrorMessage id={ids.errorId} text={error} />
    </>
  );
}

/** The web group: a fieldset whose legend names it and whose description points at the hint and error. */
function WebGroup({ ids, ...content }: GroupFrameProps) {
  return (
    <WebGroupFrame id={ids.controlId} {...describedByAttribute(ids.describedBy)}>
      <GroupContent ids={ids} {...content} isLegend />
    </WebGroupFrame>
  );
}

/** The native group: a view with the radiogroup role, named by its label. */
function NativeGroup({
  ids,
  label,
  required,
  requiredText,
  disabled,
  ...content
}: GroupFrameProps) {
  return (
    <NativeGroupFrame
      id={ids.controlId}
      role="radiogroup"
      aria-label={accessibleLabel(label, required, requiredText)}
      aria-required={required}
      aria-invalid={ids.invalid}
      aria-disabled={disabled}
      aria-describedby={ids.describedBy}
    >
      <GroupContent
        ids={ids}
        label={label}
        required={required}
        requiredText={requiredText}
        disabled={disabled}
        {...content}
        isLegend={false}
      />
    </NativeGroupFrame>
  );
}

function describedByAttribute(describedBy: string | undefined): { 'aria-describedby'?: string } {
  return describedBy === undefined ? {} : { 'aria-describedby': describedBy };
}

/** The group only ever sets a value, so the parent never hears undefined. */
function reportChoice(
  onValueChange: ((value: string) => void) | undefined
): (next: string | undefined) => void {
  return (next) => {
    if (next !== undefined) {
      onValueChange?.(next);
    }
  };
}

/**
 * A set of options where the person picks one. The web renders a fieldset of real radio inputs
 * that share a name, so the arrow keys move between them as the browser always does. Native
 * renders a radiogroup of pressable radios.
 */
export function RadioGroup({
  label,
  value,
  defaultValue,
  onValueChange,
  hint,
  error,
  required = false,
  requiredText = 'required',
  disabled = false,
  id,
  name,
  children,
}: RadioGroupProps) {
  const ids = useChoiceIds(id, hint, error);
  const generatedName = useId();
  const [chosen, setChosen] = useControllableState(
    value,
    defaultValue,
    reportChoice(onValueChange)
  );
  const Group = isWeb ? WebGroup : NativeGroup;

  return (
    <RadioGroupContext
      value={{
        name: name ?? generatedName,
        value: chosen,
        select: setChosen,
        required,
        invalid: ids.invalid,
        disabled,
      }}
    >
      <Group
        ids={ids}
        label={label}
        hint={hint}
        error={error}
        required={required}
        requiredText={requiredText}
        disabled={disabled}
      >
        {children}
      </Group>
    </RadioGroupContext>
  );
}

export interface RadioGroupItemProps {
  value: string;
  label: string;
  /** Turns off this option only. `disabled` on the group turns off every option. */
  disabled?: boolean | undefined;
}

interface RadioControlProps {
  value: string;
  label: string;
  isChecked: boolean;
  isDisabled: boolean;
  group: RadioGroupContextValue;
}

function WebRadio({ value, label, isChecked, isDisabled, group }: RadioControlProps) {
  return (
    <ChoiceRow render="label" disabled={isDisabled}>
      <ChoiceBoxSlot>
        <WebRadioInput
          type="radio"
          name={group.name}
          value={value}
          checked={isChecked}
          required={group.required}
          isChecked={isChecked}
          invalid={group.invalid}
          disabled={isDisabled}
          onChange={(event) => {
            const { target } = event;
            if (target instanceof HTMLInputElement && target.checked) {
              group.select(value);
            }
          }}
        />
        {isChecked && <RadioDot aria-hidden disabled={isDisabled} />}
      </ChoiceBoxSlot>
      <ChoiceLabel disabled={isDisabled}>{label}</ChoiceLabel>
    </ChoiceRow>
  );
}

function NativeRadio({ value, label, isChecked, isDisabled, group }: RadioControlProps) {
  return (
    <ChoiceRow
      role="radio"
      aria-checked={isChecked}
      aria-label={label}
      aria-disabled={isDisabled}
      disabled={isDisabled}
      onPress={() => {
        if (!isDisabled) {
          group.select(value);
        }
      }}
    >
      <NativeRadioBox isChecked={isChecked} invalid={group.invalid} disabled={isDisabled}>
        {isChecked && <RadioDot aria-hidden disabled={isDisabled} />}
      </NativeRadioBox>
      <ChoiceLabel disabled={isDisabled}>{label}</ChoiceLabel>
    </ChoiceRow>
  );
}

/** One option in a `RadioGroup`, with its label beside it. The whole row is the touch target. */
export function RadioGroupItem({ value, label, disabled = false }: RadioGroupItemProps) {
  const group = useRadioGroup();
  const Radio = isWeb ? WebRadio : NativeRadio;
  return (
    <Radio
      value={value}
      label={label}
      isChecked={group.value === value}
      isDisabled={group.disabled || disabled}
      group={group}
    />
  );
}
