import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import {
  Badge,
  MonoValue,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from '@cteic/ui-tamagui';

const TRANSFERS = [
  { id: 't1', to: '0x71c7656ec7ab88b098defb751b7401b5f6d8976f', amount: '1,250.00', ok: true },
  { id: 't2', to: '0x2546bcd3c84621e976d8185a91a922ae77ecec30', amount: '84.10', ok: false },
];

const meta = {
  title: 'Components/Table',
  component: Table,
  args: { caption: 'Recent transfers' },
  render: (args) => (
    <Table {...args}>
      <TableHead>
        <TableRow>
          <TableHeaderCell>Recipient</TableHeaderCell>
          <TableHeaderCell isNumeric>Amount</TableHeaderCell>
          <TableHeaderCell>Status</TableHeaderCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {TRANSFERS.map((transfer) => (
          <TableRow key={transfer.id}>
            <TableCell>
              <MonoValue value={transfer.to} />
            </TableCell>
            <TableCell isNumeric>{transfer.amount}</TableCell>
            <TableCell>
              <Badge tone={transfer.ok ? 'success' : 'danger'}>
                {transfer.ok ? 'Confirmed' : 'Failed'}
              </Badge>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  ),
} satisfies Meta<typeof Table>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('table', { name: 'Recent transfers' })).toBeInTheDocument();
    await expect(canvas.getAllByRole('columnheader')).toHaveLength(3);
    await expect(canvas.getAllByRole('row')).toHaveLength(3);
  },
};

export const RowHeaders: Story = {
  args: { caption: 'Fees by network' },
  render: (args) => (
    <Table {...args}>
      <TableHead>
        <TableRow>
          <TableHeaderCell>Network</TableHeaderCell>
          <TableHeaderCell isNumeric>Fee</TableHeaderCell>
        </TableRow>
      </TableHead>
      <TableBody>
        <TableRow>
          <TableHeaderCell scope="row">Mainnet</TableHeaderCell>
          <TableCell isNumeric>2.40</TableCell>
        </TableRow>
        <TableRow>
          <TableHeaderCell scope="row">Testnet</TableHeaderCell>
          <TableCell isNumeric>0.00</TableCell>
        </TableRow>
      </TableBody>
    </Table>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole('rowheader')).toHaveLength(2);
  },
};

export const LongTextWraps: Story = {
  args: { caption: 'A caption long enough to wrap when the table sits in a narrow column' },
  decorators: [
    (Story) => (
      <Stack maxWidth={320}>
        <Story />
      </Stack>
    ),
  ],
};

export const Empty: Story = {
  args: { caption: 'No transfers yet' },
  render: (args) => (
    <Table {...args}>
      <TableHead>
        <TableRow>
          <TableHeaderCell>Recipient</TableHeaderCell>
          <TableHeaderCell isNumeric>Amount</TableHeaderCell>
        </TableRow>
      </TableHead>
      <TableBody />
    </Table>
  ),
};

export const Dark: Story = { globals: { theme: 'dark' } };
