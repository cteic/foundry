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

it('moves the thumb without a transition for a reader who asks for less motion', async () => {
  const user = userEvent.setup();
  render(
    <TestProvider>
      <Switch label="Dark mode" />
    </TestProvider>
  );
  const control = screen.getByRole('switch', { name: 'Dark mode' });

  await user.click(control);

  expect(control).toBeChecked();
  const thumb = control.querySelector('[name="SwitchThumb"]');
  expect(thumb).toBeInstanceOf(HTMLElement);
  expect(thumb?.getAttribute('style') ?? '').not.toContain('transition');
});
