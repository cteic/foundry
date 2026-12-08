import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, waitFor } from 'storybook/test';

import { CopyButton, MonoValue, Stack } from '@cteic/ui-tamagui';

const HASH = '0x71c7656ec7ab88b098defb751b7401b5f6d8976f';

function copyAlwaysWorks(): Promise<void> {
  return Promise.resolve();
}

function copyAlwaysFails(): Promise<void> {
  return Promise.reject(new Error('Permission denied'));
}

const meta = {
  title: 'Components/CopyButton',
  component: CopyButton,
  // A stub clipboard, because a test browser does not grant clipboard access by default.
  args: { value: HASH, label: 'Copy hash', copy: fn(copyAlwaysWorks) },
} satisfies Meta<typeof CopyButton>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Copied: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Copy hash' }));
    await expect(args.copy).toHaveBeenCalledWith(HASH);
    await waitFor(() => expect(canvas.getByRole('status')).toHaveTextContent('Copied'));
  },
};

export const Failed: Story = {
  args: { copy: fn(copyAlwaysFails) },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Copy hash' }));
    await waitFor(() => expect(canvas.getByRole('status')).toHaveTextContent('Could not copy'));
  },
};

export const StatusClears: Story = {
  args: { resetAfterMs: 300 },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Copy hash' }));
    // One visible message beside the button, and one in the shared live region.
    await waitFor(() => expect(canvas.getAllByText('Copied')).toHaveLength(2));
    // The visible message clears after the delay. The live region keeps its last message.
    await waitFor(() => expect(canvas.getAllByText('Copied')).toHaveLength(1), { timeout: 2000 });
  },
};

export const WithContext: Story = {
  args: { label: 'Copy address', context: 'of output 1' },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('button', { name: 'Copy address of output 1' })
    ).toBeInTheDocument();
  },
};

export const CustomMessages: Story = {
  args: { copiedMessage: 'Hash copied to the clipboard', failedMessage: 'Copy blocked' },
};

export const Disabled: Story = {
  args: { disabled: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Copy hash' })).toBeDisabled();
  },
};

export const BesideAValue: Story = {
  render: (args) => (
    <Stack direction="horizontal" gap="sm" align="center">
      <MonoValue value={HASH} />
      <CopyButton {...args} />
    </Stack>
  ),
};

export const BesideAValueDark: Story = { ...BesideAValue, globals: { theme: 'dark' } };
