// @vitest-environment jsdom
import './test-setup.js';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';

import { defaultLightTheme } from '@cteic/tokens';

import { Button, type ButtonProps } from './button.js';
import { TestProvider } from './test-provider.js';

function renderButton(props: Partial<ButtonProps> = {}) {
  const onPress = vi.fn();
  const user = userEvent.setup();
  render(
    <TestProvider>
      <form aria-label="Export">
        <Button onPress={onPress} {...props}>
          Export
        </Button>
      </form>
    </TestProvider>
  );
  return { onPress, user };
}

function ExportCounter({ variant }: Pick<ButtonProps, 'variant'>) {
  const [exports, setExports] = useState(0);
  return (
    <>
      <Button
        variant={variant}
        onPress={() => {
          setExports((count) => count + 1);
        }}
      >
        Export
      </Button>
      <output>{`Exported ${String(exports)} times`}</output>
    </>
  );
}

function renderCounter(variant?: ButtonProps['variant']) {
  const user = userEvent.setup();
  render(
    <TestProvider>
      <ExportCounter variant={variant} />
    </TestProvider>
  );
  return { user };
}

it('runs its action when clicked', async () => {
  const { user } = renderCounter();

  await user.click(screen.getByRole('button', { name: 'Export' }));

  expect(screen.getByRole('status')).toHaveTextContent('Exported 1 times');
});

it('runs its action once for Enter and once for Space', async () => {
  const { user } = renderCounter();

  await user.tab();
  expect(screen.getByRole('button', { name: 'Export' })).toHaveFocus();

  await user.keyboard('{Enter}');
  expect(screen.getByRole('status')).toHaveTextContent('Exported 1 times');

  await user.keyboard(' ');
  expect(screen.getByRole('status')).toHaveTextContent('Exported 2 times');
});

it('does not submit the surrounding form', async () => {
  const { user } = renderButton();
  const onSubmit = vi.fn((event: SubmitEvent) => {
    event.preventDefault();
  });
  screen.getByRole('form', { name: 'Export' }).addEventListener('submit', onSubmit);

  await user.click(screen.getByRole('button', { name: 'Export' }));

  expect(onSubmit).not.toHaveBeenCalled();
});

it('ignores clicks while disabled', async () => {
  const { onPress, user } = renderButton({ disabled: true });

  await user.click(screen.getByRole('button', { name: 'Export' }));

  expect(screen.getByRole('button', { name: 'Export' })).toBeDisabled();
  expect(onPress).not.toHaveBeenCalled();
});

it('renders a native button element on the web', () => {
  renderButton();

  expect(screen.getByRole('button', { name: 'Export' }).tagName).toBe('BUTTON');
});

it('shows a disabled button with a dashed outline over a clear border, which Android can draw', () => {
  renderButton({ disabled: true });

  const style = getComputedStyle(screen.getByRole('button', { name: 'Export' }));
  expect(style.outlineStyle).toBe('dashed');
  expect(style.outlineWidth).toBe('1px');
  expect(style.borderTopColor).toBe('rgba(0, 0, 0, 0)');
});

function toRgb(hex: string): string {
  const channels = [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16));
  return `rgb(${channels.join(', ')})`;
}

it('shows a quiet button as a muted label with no fill', () => {
  renderButton({ variant: 'quiet' });

  expect(getComputedStyle(screen.getByRole('button', { name: 'Export' })).backgroundColor).toBe(
    'rgba(0, 0, 0, 0)'
  );
  expect(getComputedStyle(screen.getByText('Export')).color).toBe(
    toRgb(defaultLightTheme.colors.textMuted)
  );
});

it('still runs the action of a quiet button', async () => {
  const { user } = renderCounter('quiet');

  await user.click(screen.getByRole('button', { name: 'Export' }));

  expect(screen.getByRole('status')).toHaveTextContent('Exported 1 times');
});

/** The colours a hover on the button gives this label, read from the page's style rules. */
function hoverColors(label: HTMLElement): string[] {
  const rules = Array.from(document.styleSheets)
    .flatMap((sheet) => Array.from(sheet.cssRules))
    .flatMap((rule) => (rule instanceof CSSMediaRule ? Array.from(rule.cssRules) : [rule]));
  return rules.flatMap((rule) => {
    const isHoverRule = rule instanceof CSSStyleRule && rule.selectorText.includes(':hover');
    const isForLabel =
      isHoverRule && Array.from(label.classList).some((name) => rule.selectorText.includes(name));
    return isForLabel && rule.style.color !== '' ? [rule.style.color] : [];
  });
}

it('gives the quiet label the text colour on hover, and keeps a disabled one muted', () => {
  render(
    <TestProvider>
      <Button variant="quiet">Skip</Button>
      <Button variant="quiet" disabled>
        Export
      </Button>
    </TestProvider>
  );

  expect(hoverColors(screen.getByText('Skip'))).toEqual(['var(--text)']);
  expect(hoverColors(screen.getByText('Export'))).toEqual(['var(--textMuted)']);
});

it('shows a disabled quiet button with the dashed outline of every disabled button', () => {
  renderButton({ variant: 'quiet', disabled: true });

  const button = screen.getByRole('button', { name: 'Export' });
  expect(button).toBeDisabled();
  expect(getComputedStyle(button).outlineStyle).toBe('dashed');
});
