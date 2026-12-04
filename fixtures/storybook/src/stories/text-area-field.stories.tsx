import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn } from 'storybook/test';

import { TextAreaField } from '@cteic/ui-tamagui';

const meta = {
  title: 'Components/TextAreaField',
  component: TextAreaField,
  args: { label: 'Notes', onChangeText: fn() },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 360 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof TextAreaField>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole('textbox', { name: 'Notes' }), 'one{Enter}two');
    await expect(args.onChangeText).toHaveBeenLastCalledWith('one\ntwo');
  },
};

export const WithHint: Story = {
  args: { hint: 'Up to 200 characters' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('textbox', { name: 'Notes' })).toHaveAccessibleDescription(
      'Up to 200 characters'
    );
  },
};

export const Required: Story = {
  args: { required: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('textbox', { name: 'Notes (required)' })).toBeRequired();
  },
};

export const Invalid: Story = {
  args: { error: 'Enter a note' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('textbox', { name: 'Notes' })).toBeInvalid();
    await expect(canvas.getByRole('alert')).toHaveTextContent('Enter a note');
  },
};

export const Disabled: Story = {
  args: { disabled: true, defaultValue: 'Read only for now' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('textbox', { name: 'Notes' })).toBeDisabled();
  },
};

export const LongText: Story = {
  args: {
    rows: 4,
    hint: 'A long hint that wraps onto more than one line in a narrow column under the label.',
    defaultValue:
      'A long note that runs past the width of the field, so the text wraps inside the box. '.repeat(
        4
      ),
  },
};

export const LongTextDark: Story = { ...LongText, globals: { theme: 'dark' } };
