import { describe, expect, it, vi } from 'vitest';

import { advanceFixedStep, createLoop, MAX_FRAME_MS } from './loop.ts';

describe('advanceFixedStep', () => {
  it('runs whole steps and carries the remainder', () => {
    expect(advanceFixedStep(0, 35, 10)).toEqual({ steps: 3, accumulator: 5, alpha: 0.5 });
  });

  it('adds the carried time to the next frame', () => {
    expect(advanceFixedStep(5, 5, 10).steps).toBe(1);
  });

  it('caps a long gap so a woken tab does not replay minutes', () => {
    expect(advanceFixedStep(0, 60_000, 10).steps).toBe(MAX_FRAME_MS / 10);
  });

  it('treats a negative gap as no time', () => {
    expect(advanceFixedStep(0, -50, 10).steps).toBe(0);
  });

  it.each([0, -1, 0.1, Number.NaN, Number.POSITIVE_INFINITY])(
    'rejects invalid step %s',
    (stepMs) => {
      expect(() => advanceFixedStep(0, 10, stepMs)).toThrow(RangeError);
    }
  );
});

function fakePage() {
  let pending: ((timeMs: number) => void) | null = null;
  const listeners = new Set<() => void>();
  const page = {
    hidden: false,
    scheduler: {
      request: (callback: (timeMs: number) => void) => {
        pending = callback;
        return 1;
      },
      cancel: () => {
        pending = null;
      },
    },
    visibility: {
      get hidden() {
        return page.hidden;
      },
      addEventListener: (_type: 'visibilitychange', listener: () => void) =>
        listeners.add(listener),
      removeEventListener: (_type: 'visibilitychange', listener: () => void) =>
        listeners.delete(listener),
    },
    frame(timeMs: number) {
      const callback = pending;
      pending = null;
      callback?.(timeMs);
    },
    setHidden(hidden: boolean) {
      page.hidden = hidden;
      for (const listener of listeners) listener();
    },
    get waiting() {
      return pending !== null;
    },
  };
  return page;
}

function setup() {
  const page = fakePage();
  const step = vi.fn();
  const render = vi.fn();
  const loop = createLoop({ step, render, stepMs: 10, ...page });
  return { page, step, render, loop };
}

describe('createLoop', () => {
  it('steps at a fixed rate and renders once a frame', () => {
    const { page, step, render, loop } = setup();
    loop.start();
    page.frame(0);
    page.frame(30);
    expect(step).toHaveBeenCalledTimes(3);
    expect(render).toHaveBeenCalledTimes(2);
  });

  it('stops when paused', () => {
    const { page, loop } = setup();
    loop.start();
    loop.pause();
    expect(page.waiting).toBe(false);
    expect(loop.isRunning).toBe(false);
  });

  it('rejects invalid options before subscribing to visibility', () => {
    const page = fakePage();
    const subscribe = vi.spyOn(page.visibility, 'addEventListener');
    expect(() => createLoop({ step: vi.fn(), render: vi.fn(), stepMs: 0, ...page })).toThrow(
      RangeError
    );
    expect(subscribe).not.toHaveBeenCalled();
  });

  it('does not wake a disposed loop if start is called again', () => {
    const { page, loop } = setup();
    loop.start();
    loop.dispose();
    loop.start();
    expect(page.waiting).toBe(false);
    expect(loop.isRunning).toBe(false);
  });

  it('disposes from render without scheduling another frame', () => {
    const { page, render, loop } = setup();
    render.mockImplementation(() => {
      loop.dispose();
    });
    loop.start();
    page.frame(0);
    page.frame(30);
    expect(page.waiting).toBe(false);
    expect(render).toHaveBeenCalledOnce();
  });

  it('pauses from step without processing later steps or rendering', () => {
    const { page, step, render, loop } = setup();
    step.mockImplementation(() => {
      loop.pause();
    });
    loop.start();
    page.frame(0);
    page.frame(30);
    expect(step).toHaveBeenCalledOnce();
    expect(render).toHaveBeenCalledOnce();
    expect(page.waiting).toBe(false);
  });

  it('stops while the page is hidden and resumes when shown', () => {
    const { page, step, loop } = setup();
    loop.start();
    page.frame(0);
    page.setHidden(true);
    expect(page.waiting).toBe(false);
    page.setHidden(false);
    page.frame(5_000);
    expect(step).not.toHaveBeenCalled();
    expect(page.waiting).toBe(true);
  });

  it('does not wake a paused loop when the page is shown', () => {
    const { page, loop } = setup();
    page.setHidden(true);
    page.setHidden(false);
    expect(page.waiting).toBe(false);
    loop.dispose();
  });
});
