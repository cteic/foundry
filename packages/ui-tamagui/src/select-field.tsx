import { html, isWeb, styled, Text, View } from '@tamagui/core';
import { useState } from 'react';

import {
  controlStyle,
  controlVariants,
  FieldShell,
  webRequired,
  type FieldBaseProps,
  type FieldControlProps,
} from './field-frame.js';
import { usePickOption, type SelectOption } from './platform.js';

const WebSelect = styled(html.select, {
  name: 'FieldSelect',
  ...controlStyle,
  cursor: 'pointer',
  variants: controlVariants,
});

const NativeTrigger = styled(View, {
  name: 'FieldSelectTrigger',
  ...controlStyle,
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 'sm',
  variants: controlVariants,
});

const TriggerText = styled(Text, {
  name: 'FieldSelectValue',
  fontFamily: 'body',
  fontSize: 'md',
  color: 'text',
  flexShrink: 1,

  variants: {
    isPlaceholder: {
      true: { color: 'textMuted' },
    },
  } as const,
});

const OptionList = styled(View, {
  name: 'FieldSelectList',
  borderWidth: 1,
  borderColor: 'borderStrong',
  borderRadius: 'sm',
  overflow: 'hidden',
});

const OptionRow = styled(View, {
  name: 'FieldSelectOption',
  minHeight: 'controlMd',
  paddingHorizontal: 'sm',
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  backgroundColor: { default: 'bg', press: 'secondary' },
  borderBottomWidth: 1,
  borderColor: 'border',
});

const OptionText = styled(Text, {
  name: 'FieldSelectOptionText',
  fontFamily: 'body',
  fontSize: 'md',
  color: 'text',

  variants: {
    isSelected: {
      true: { fontWeight: '600' },
    },
  } as const,
});

export type { SelectOption } from './platform.js';

export interface SelectFieldProps extends FieldBaseProps {
  options: readonly SelectOption[];
  /** The selected value. Leave it undefined to show the placeholder. */
  value?: string | undefined;
  onValueChange?: ((value: string) => void) | undefined;
  /** Shown until a value is chosen. The person cannot choose it back. */
  placeholder?: string | undefined;
  /** The form field name, on the web. */
  name?: string | undefined;
}

interface ControlProps {
  control: FieldControlProps;
  label: string;
  options: readonly SelectOption[];
  value: string | undefined;
  onValueChange: ((value: string) => void) | undefined;
  placeholder: string;
  name: string | undefined;
}

/** Drops keys whose value is undefined, for an element whose props do not accept undefined. */
function definedOnly(props: Readonly<Record<string, string | undefined>>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(props).filter((entry): entry is [string, string] => entry[1] !== undefined)
  );
}

function WebSelectControl({
  control,
  options,
  value,
  onValueChange,
  placeholder,
  name,
}: ControlProps) {
  const { 'aria-describedby': describedBy, ...rest } = control;
  return (
    <WebSelect
      {...rest}
      {...definedOnly({ name, 'aria-describedby': describedBy })}
      // The browser then refuses to submit a form while the placeholder is still showing.
      {...webRequired(control['aria-required'])}
      value={value ?? ''}
      onChange={(event) => {
        const { target } = event;
        if (target instanceof HTMLSelectElement) {
          onValueChange?.(target.value);
        }
      }}
    >
      <option value="" disabled>
        {placeholder}
      </option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </WebSelect>
  );
}

interface OptionListProps {
  label: string;
  options: readonly SelectOption[];
  value: string | undefined;
  onChoose: (value: string) => void;
}

/** The built-in list a native field opens when the app gives no picker: one radio per option. */
function InlineOptions({ label, options, value, onChoose }: OptionListProps) {
  return (
    <OptionList role="radiogroup" aria-label={label}>
      {options.map((option) => {
        const isSelected = option.value === value;
        return (
          <OptionRow
            key={option.value}
            role="radio"
            aria-checked={isSelected}
            aria-label={option.label}
            onPress={() => {
              onChoose(option.value);
            }}
          >
            <OptionText isSelected={isSelected}>{option.label}</OptionText>
            {isSelected && <OptionText aria-hidden>✓</OptionText>}
          </OptionRow>
        );
      })}
    </OptionList>
  );
}

/**
 * The native control: a field that shows the chosen option. Pressing it opens the app's picker
 * when `PlatformProvider` has one, or a list of options under the field when it has none.
 */
export function NativeSelectControl({
  control,
  label,
  options,
  value,
  onValueChange,
  placeholder,
}: ControlProps) {
  const pickOption = usePickOption();
  const [isOpen, setIsOpen] = useState(false);
  const chosen = options.find((option) => option.value === value);

  function choose(next: string) {
    setIsOpen(false);
    onValueChange?.(next);
  }

  async function handlePress() {
    if (pickOption === undefined) {
      setIsOpen((open) => !open);
      return;
    }
    const picked = await pickOption({ title: label, options, value });
    if (picked !== undefined) {
      choose(picked);
    }
  }

  return (
    <>
      <NativeTrigger
        id={control.id}
        invalid={control.invalid}
        disabled={control.disabled}
        role="button"
        aria-label={`${control['aria-label']}, ${chosen?.label ?? placeholder}`}
        aria-expanded={pickOption === undefined ? isOpen : undefined}
        aria-describedby={control['aria-describedby']}
        aria-disabled={control.disabled}
        onPress={() => {
          void handlePress();
        }}
      >
        <TriggerText isPlaceholder={chosen === undefined}>
          {chosen?.label ?? placeholder}
        </TriggerText>
        <TriggerText aria-hidden>▾</TriggerText>
      </NativeTrigger>
      {isOpen && <InlineOptions label={label} options={options} value={value} onChoose={choose} />}
    </>
  );
}

/**
 * A choice from a list, with a label, an optional hint and an optional error. The web renders the
 * browser's own select, which every screen reader and keyboard supports. Native shows the app's
 * picker, or a list of options under the field.
 */
export function SelectField({
  options,
  value,
  onValueChange,
  placeholder = 'Choose an option',
  name,
  ...field
}: SelectFieldProps) {
  const Control = isWeb ? WebSelectControl : NativeSelectControl;
  return (
    <FieldShell {...field}>
      {(control) => (
        <Control
          control={control}
          label={field.label}
          options={options}
          value={value}
          onValueChange={onValueChange}
          placeholder={placeholder}
          name={name}
        />
      )}
    </FieldShell>
  );
}
