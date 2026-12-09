// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useSky, type UseSkyOptions } from './use-sky.ts';

const DONABATE = { latitude: 53.487, longitude: -6.107 };
const NOON: UseSkyOptions = { now: '2026-06-21T12:00:00Z', ...DONABATE };

describe('useSky', () => {
  it('returns the sky for the moment it is given', () => {
    const { result } = renderHook(() => useSky({ now: '2026-12-21T00:00:00Z', ...DONABATE }));
    expect(result.current).toMatchObject({ phase: 'night', disc: 'moon', lift: 0 });
  });

  it('moves the sky on when now changes, and keeps it when now does not', () => {
    const { result, rerender } = renderHook((options: UseSkyOptions) => useSky(options), {
      initialProps: NOON,
    });
    const noon = result.current;
    expect(noon.phase).toBe('day');
    rerender({ now: Date.parse('2026-06-21T12:00:00Z'), ...DONABATE });
    expect(result.current).toBe(noon);
    rerender({ now: '2026-06-21T19:50:00Z', ...DONABATE });
    expect(result.current.phase).toBe('sunset');
  });
});
