// @vitest-environment jsdom
import './test-setup.js';

import { render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';

import { DefinitionList, Fact } from './definition-list.js';

function renderInvoiceFacts() {
  render(
    <section aria-label="Invoice">
      <DefinitionList>
        <Fact term="Amount" detail="0.0025 BTC">
          250,000 sats
        </Fact>
        <Fact term="Payment hash" isMono>
          5f3a…91c2
        </Fact>
      </DefinitionList>
    </section>
  );
  return screen.getByRole('region', { name: 'Invoice' });
}

it('pairs each term with its description, in order', () => {
  const list = renderInvoiceFacts();

  const terms = within(list)
    .getAllByRole('term')
    .map((term) => term.textContent);
  const descriptions = within(list)
    .getAllByRole('definition')
    .map((description) => description.textContent);

  expect(terms).toEqual(['Amount', 'Payment hash']);
  expect(descriptions).toEqual(['250,000 sats0.0025 BTC', '5f3a…91c2']);
});

it('keeps the secondary line inside the description it belongs to', () => {
  renderInvoiceFacts();

  expect(screen.getByText('0.0025 BTC').closest('dd')).toHaveTextContent('250,000 sats');
});
