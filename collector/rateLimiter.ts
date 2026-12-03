/** Two requests per second: one request may start every 500 ms. */
export const MIN_INTERVAL_MS = 500;

export type RateLimiter = <T>(task: () => Promise<T>) => Promise<T>;

export type RateLimiterOptions = {
  minIntervalMs?: number;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
};

export const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Spaces the start of tasks at least `minIntervalMs` apart, in call order.
 * The slot is reserved synchronously, so concurrent callers get distinct slots.
 */
export function createRateLimiter(options: RateLimiterOptions = {}): RateLimiter {
  const { minIntervalMs = MIN_INTERVAL_MS, now = Date.now, sleep: wait = sleep } = options;
  let nextSlot = 0;

  return async (task) => {
    const current = now();
    const start = Math.max(current, nextSlot);
    nextSlot = start + minIntervalMs;
    if (start > current) await wait(start - current);
    return task();
  };
}

/** Shared by every ATS call in a run. */
export const defaultLimiter: RateLimiter = createRateLimiter();
