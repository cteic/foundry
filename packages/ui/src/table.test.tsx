// @vitest-environment jsdom
import './test-setup.js';

import { render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';

import { Badge } from './badge.js';
import { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow } from './table.js';
import { TestProvider } from './test-provider.js';

function renderTable() {
  render(
    <TestProvider>
      <Table caption="Recent transfers">
        <TableHead>
          <TableRow>
            <TableHeaderCell>Account</TableHeaderCell>
            <TableHeaderCell isNumeric>Amount</TableHeaderCell>
            <TableHeaderCell>Status</TableHeaderCell>
          </TableRow>
        </TableHead>
        <TableBody>
          <TableRow>
            <TableHeaderCell scope="row">Savings</TableHeaderCell>
            <TableCell isNumeric>120.00</TableCell>
            <TableCell>
              <Badge tone="success">Sent</Badge>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </TestProvider>
  );
}

it('names the table with its caption', () => {
  renderTable();

  const table = screen.getByRole('table', { name: 'Recent transfers' });
  expect(table.tagName).toBe('TABLE');
  expect(within(table).getByText('Recent transfers').tagName).toBe('CAPTION');
});

it('scopes header cells to columns and the first cell of a body row to its row', () => {
  renderTable();

  const columns = screen.getAllByRole('columnheader');
  expect(columns.map((cell) => cell.textContent)).toEqual(['Account', 'Amount', 'Status']);
  expect(columns[0]).toHaveAttribute('scope', 'col');
  expect(screen.getByRole('rowheader', { name: 'Savings' })).toHaveAttribute('scope', 'row');
});

it('groups rows into a head and a body, with a cell for each value', () => {
  renderTable();

  expect(screen.getAllByRole('rowgroup')).toHaveLength(2);
  expect(screen.getAllByRole('row')).toHaveLength(2);
  expect(screen.getAllByRole('cell').map((cell) => cell.textContent)).toEqual(['120.00', 'Sent']);
});

it('renders a component inside a cell as it is', () => {
  renderTable();

  expect(within(screen.getByRole('cell', { name: 'Sent' })).getByText('Sent')).toBeVisible();
});

it('shows a number given as a cell value', () => {
  render(
    <TestProvider>
      <Table caption="Totals">
        <TableBody>
          <TableRow>
            <TableCell isNumeric>{120}</TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </TestProvider>
  );

  expect(screen.getByRole('cell', { name: '120' })).toBeVisible();
});
