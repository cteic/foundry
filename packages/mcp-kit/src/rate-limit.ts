/** Decides whether a caller may make one more request now. */
export interface RateLimiter {
  take: (key: string) => { isAllowed: boolean; retryAfterSeconds: number };
}

export interface FixedWindowOptions {
  limit: number;
  windowMs: number;
  clock?: () => number;
}

/**
 * A per-key fixed-window limiter held in this process's memory. It is right for one long-lived
 * process. A server on several instances or a serverless host needs a shared store instead,
 * behind the same `RateLimiter` interface.
 */
export function createFixedWindowLimiter(options: FixedWindowOptions): RateLimiter {
  const clock = options.clock ?? Date.now;
  const windows = new Map<string, { start: number; count: number }>();
  return {
    take(key) {
      const now = clock();
      const current = windows.get(key);
      const window =
        current === undefined || now - current.start >= options.windowMs
          ? { start: now, count: 0 }
          : current;
      window.count += 1;
      windows.set(key, window);
      if (windows.size > 10_000) pruneExpired(windows, now, options.windowMs);
      const retryAfterSeconds = Math.ceil((window.start + options.windowMs - now) / 1000);
      return { isAllowed: window.count <= options.limit, retryAfterSeconds };
    },
  };
}

function pruneExpired(
  windows: Map<string, { start: number; count: number }>,
  now: number,
  windowMs: number
): void {
  for (const [key, window] of windows) if (now - window.start >= windowMs) windows.delete(key);
}
