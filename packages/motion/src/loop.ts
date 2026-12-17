/** The longest gap one frame may cover. A tab back from sleep does not replay minutes of steps. */
export const MAX_FRAME_MS = 250;

export interface FixedStepResult {
  /** Whole steps to run this frame. */
  steps: number;
  /** Time left over, carried into the next frame. */
  accumulator: number;
  /** How far the frame falls between the last step and the next, from 0 to 1. */
  alpha: number;
}

/**
 * Split elapsed frame time into fixed steps, so the simulation runs at the
 * same speed on a 60Hz and a 120Hz screen. Elapsed time is capped at
 * `MAX_FRAME_MS`, which stops a slow frame from causing more slow frames.
 */
export function advanceFixedStep(
  accumulator: number,
  elapsedMs: number,
  stepMs: number
): FixedStepResult {
  let left = accumulator + Math.min(Math.max(elapsedMs, 0), MAX_FRAME_MS);
  let steps = 0;
  while (left >= stepMs) {
    left -= stepMs;
    steps += 1;
  }
  return { steps, accumulator: left, alpha: left / stepMs };
}

export interface FrameScheduler {
  request: (callback: (timeMs: number) => void) => number;
  cancel: (id: number) => void;
}

export interface VisibilitySource {
  readonly hidden: boolean;
  addEventListener: (type: 'visibilitychange', listener: () => void) => void;
  removeEventListener: (type: 'visibilitychange', listener: () => void) => void;
}

export interface LoopOptions {
  /** Advance the simulation by one fixed step of `stepMs`. */
  step: (stepMs: number) => void;
  /** Draw the current state. */
  render: (alpha: number) => void;
  /** Defaults to 1000 / 60. */
  stepMs?: number;
  /** Defaults to `requestAnimationFrame`. */
  scheduler?: FrameScheduler;
  /** Defaults to `document`. The loop stops while it is hidden. */
  visibility?: VisibilitySource;
}

export interface Loop {
  start: () => void;
  pause: () => void;
  /** Pause and stop listening for visibility changes. */
  dispose: () => void;
  readonly isRunning: boolean;
}

const browserScheduler: FrameScheduler = {
  request: (callback) => requestAnimationFrame(callback),
  cancel: (id) => {
    cancelAnimationFrame(id);
  },
};

function watchVisibility(
  visibility: VisibilitySource,
  onHide: () => void,
  onShow: () => void
): () => void {
  const listener = () => {
    if (visibility.hidden) onHide();
    else onShow();
  };
  visibility.addEventListener('visibilitychange', listener);
  return () => {
    visibility.removeEventListener('visibilitychange', listener);
  };
}

/**
 * A fixed-step animation loop that a pause control can stop. It also stops
 * while the page is hidden, so a background tab spends no battery.
 */
export function createLoop({
  step,
  render,
  stepMs = 1000 / 60,
  scheduler = browserScheduler,
  visibility = document,
}: LoopOptions): Loop {
  let isRunning = false;
  let frameId: number | null = null;
  let lastMs: number | null = null;
  let accumulator = 0;

  function halt() {
    if (frameId !== null) scheduler.cancel(frameId);
    frameId = null;
    lastMs = null;
  }

  function frame(timeMs: number) {
    const result = advanceFixedStep(accumulator, lastMs === null ? 0 : timeMs - lastMs, stepMs);
    lastMs = timeMs;
    accumulator = result.accumulator;
    for (let index = 0; index < result.steps; index++) step(stepMs);
    render(result.alpha);
    frameId = scheduler.request(frame);
  }

  function resume() {
    if (isRunning && frameId === null && !visibility.hidden) frameId = scheduler.request(frame);
  }

  const unwatch = watchVisibility(visibility, halt, resume);

  function pause() {
    isRunning = false;
    halt();
  }

  return {
    start() {
      isRunning = true;
      resume();
    },
    pause,
    dispose() {
      pause();
      unwatch();
    },
    get isRunning() {
      return isRunning;
    },
  };
}

/** `true` when the reader has asked the system for less motion. */
export function prefersReducedMotion(): boolean {
  if (typeof matchMedia !== 'function') return false;
  return matchMedia('(prefers-reduced-motion: reduce)').matches;
}
