// @vitest-environment jsdom
import './test-setup.js';

import type * as TamaguiCore from '@tamagui/core';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import { Switch } from './switch.js';
import { TestProvider } from './test-provider.js';

// Stands in for a reader whose system asks for less motion.
vi.mock('@tamagui/core', async (importOriginal) => {
  const core = await importOriginal<typeof TamaguiCore>();
  return {
    ...core,
    useMedia: () => ({ ...core.useMedia(), reduceMotion: true }),
  };
});

function translateClass(element: HTMLElement): string | undefined {
  return Array.from(element.classList).find((name) => name.startsWith('_tx-'));
}

it('moves the thumb without a transition for a reader who asks for less motion', async () => {
  const user = userEvent.setup();
  render(
    <TestProvider>
      <Switch label="Dark mode" />
    </TestProvider>
  );
  const control = screen.getByRole('switch', { name: 'Dark mode' });
  const thumb = control.querySelector('[name="SwitchThumb"]');
  if (!(thumb instanceof HTMLElement)) {
    throw new Error('The switch has no thumb');
  }
  const offPosition = translateClass(thumb);

  await user.click(control);

  expect(control).toBeChecked();
  expect(offPosition).toBeDefined();
  expect(translateClass(thumb)).toBeDefined();
  expect(translateClass(thumb)).not.toBe(offPosition);
  expect(thumb.getAttribute('style') ?? '').not.toContain('transition');
});
