// @vitest-environment jsdom
import './test-setup.js';

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';

import { Table, TableCell, TableHeaderCell } from './table.js';

function renderOutputs() {
  const user = userEvent.setup();
  render(
    <Table caption="Outputs (2)">
      <thead>
        <tr>
          <TableHeaderCell>#</TableHeaderCell>
          <TableHeaderCell isNumeric>Amount</TableHeaderCell>
        </tr>
      </thead>
      <tbody>
        <tr>
          <TableHeaderCell scope="row">0</TableHeaderCell>
          <TableCell isNumeric>1,200</TableCell>
        </tr>
        <tr>
          <TableHeaderCell scope="row">1</TableHeaderCell>
          <TableCell isNumeric>35</TableCell>
        </tr>
      </tbody>
    </Table>
  );
  return { user, table: screen.getByRole('table', { name: 'Outputs (2)' }) };
}

it('names the table with its caption', () => {
  const { table } = renderOutputs();

  expect(table).toBeVisible();
});

it('scopes the header cells to columns and the first cell of each row to its row', () => {
  const { table } = renderOutputs();

  const columns = within(table).getAllByRole('columnheader');
  const rows = within(table).getAllByRole('rowheader');

  expect(columns.map((header) => header.textContent)).toEqual(['#', 'Amount']);
  expect(rows.map((header) => header.textContent)).toEqual(['0', '1']);
});

it('lets a keyboard user focus the scroll region, which the caption names', async () => {
  const { user } = renderOutputs();

  await user.tab();

  expect(screen.getByRole('region', { name: 'Outputs (2)' })).toHaveFocus();
});
