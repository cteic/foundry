// @vitest-environment jsdom
import './test-setup.js';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it } from 'vitest';

import { SegmentedControl, type SegmentedOption } from './segmented-control.js';

type Theme = 'system' | 'light' | 'dark';

const THEMES: readonly SegmentedOption<Theme>[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

interface ThemePickerProps {
  isLabelHidden: boolean;
}

function ThemePicker({ isLabelHidden }: ThemePickerProps) {
  const [theme, setTheme] = useState<Theme>('system');
  return (
    <>
      <SegmentedControl
        label="Colour theme"
        hint="System follows your device."
        isLabelHidden={isLabelHidden}
        options={THEMES}
        value={theme}
        onChange={setTheme}
      />
      <p>Theme: {theme}</p>
    </>
  );
}

function renderPicker(isLabelHidden = false) {
  const user = userEvent.setup();
  render(<ThemePicker isLabelHidden={isLabelHidden} />);
  return { user, group: screen.getByRole('group', { name: 'Colour theme' }) };
}

it('is a named radio group with the current choice checked', () => {
  const { group } = renderPicker();

  expect(group).toHaveAccessibleDescription('System follows your device.');
  expect(screen.getByRole('radio', { name: 'System' })).toBeChecked();
  expect(screen.getAllByRole('radio')).toHaveLength(3);
});

it('selects a choice on click', async () => {
  const { user } = renderPicker();

  await user.click(screen.getByText('Dark'));

  expect(screen.getByRole('radio', { name: 'Dark' })).toBeChecked();
  expect(screen.getByText('Theme: dark')).toBeVisible();
});

it('takes one tab stop and moves the choice with the arrow keys', async () => {
  const { user } = renderPicker();

  await user.tab();
  expect(screen.getByRole('radio', { name: 'System' })).toHaveFocus();
  await user.keyboard('{ArrowRight}');

  expect(screen.getByRole('radio', { name: 'Light' })).toHaveFocus();
  expect(screen.getByText('Theme: light')).toBeVisible();

  await user.tab();

  expect(document.body).toHaveFocus();
});

it('keeps its name when the legend is hidden visually', () => {
  const { group } = renderPicker(true);

  expect(group).toBeVisible();
});
