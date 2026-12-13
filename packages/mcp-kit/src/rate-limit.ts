export interface RateLimiter {
  take: (key: string) => { isAllowed: boolean; retryAfterSeconds: number };
}

export interface FixedWindowOptions {
  limit: number;
  windowMs: number;
  clock?: () => number;
}

export function createFixedWindowLimiter(options: FixedWindowOptions): RateLimiter {
  const clock = options.clock ?? Date.now;
  const windows = new Map<string, { start: number; count: number }>();
  return {
    take(key) {
      const now = clock();
      pruneExpired(windows, now, options.windowMs);
      const current = windows.get(key);
      const window =
        current === undefined || now - current.start >= options.windowMs
          ? { start: now, count: 0 }
          : current;
      window.count += 1;
      if (window !== current) {
        windows.delete(key);
        windows.set(key, window);
      }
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
  for (const [key, window] of windows) {
    if (now - window.start < windowMs) return;
    windows.delete(key);
  }
}
