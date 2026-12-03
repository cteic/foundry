// @vitest-environment jsdom
import './test-setup.js';

import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { Skeleton } from './skeleton.js';
import { Spinner } from './spinner.js';

it('reads its label as a status', () => {
  render(<Spinner label="Loading activity" />);

  expect(screen.getByRole('status')).toHaveTextContent('Loading activity');
});

it('is hidden from the accessibility tree when it has no label', () => {
  render(
    <button type="button" aria-busy="true">
      <Spinner size="sm" /> Save
    </button>
  );

  expect(screen.queryByRole('status')).not.toBeInTheDocument();
  expect(screen.getByRole('button')).toHaveAccessibleName('Save');
});

it('holds the size of the content it stands in for and announces nothing', () => {
  render(
    <section aria-label="Balance" aria-busy="true">
      <Skeleton width="160px" height="32px" />
    </section>
  );
  const region = screen.getByRole('region', { name: 'Balance' });
  const placeholder = region.firstElementChild;

  expect(placeholder).toHaveStyle({ width: '160px', height: '32px' });
  expect(placeholder).toHaveAttribute('aria-hidden', 'true');
  expect(region).toHaveTextContent('');
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
});
