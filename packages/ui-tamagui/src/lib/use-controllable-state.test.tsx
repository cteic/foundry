// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { useControllableState } from './use-controllable-state.js';

it('keeps its own value when the parent passes none', () => {
  const onChange = vi.fn();
  const { result } = renderHook(() => useControllableState<boolean>(undefined, false, onChange));

  act(() => {
    result.current[1](true);
  });

  expect(result.current[0]).toBe(true);
  expect(onChange).toHaveBeenCalledWith(true);
});

it('shows the parent value and only reports a change when the parent owns it', () => {
  const onChange = vi.fn();
  const { result } = renderHook(() => useControllableState(false, true, onChange));

  act(() => {
    result.current[1](true);
  });

  expect(result.current[0]).toBe(false);
  expect(onChange).toHaveBeenCalledWith(true);
});
