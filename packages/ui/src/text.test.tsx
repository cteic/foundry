// @vitest-environment jsdom
import './test-setup.js';

import { render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { expect, it } from 'vitest';

import { Text } from './text.js';

it('renders a paragraph by default', () => {
  render(<Text>Your balance updates every minute.</Text>);

  expect(screen.getByText('Your balance updates every minute.').tagName).toBe('P');
});

it('renders the element named by as, with its ref typed to match', () => {
  const ref = createRef<HTMLElement>();
  render(
    <p>
      Fee{' '}
      <Text as="strong" variant="mono" ref={ref}>
        120 sats
      </Text>
    </p>
  );

  expect(ref.current?.tagName).toBe('STRONG');
  expect(screen.getByText('120 sats')).toBe(ref.current);
});
