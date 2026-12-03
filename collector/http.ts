import { defaultLimiter, sleep as realSleep, type RateLimiter } from "./rateLimiter";

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly url: string,
  ) {
    super(`HTTP ${status} for ${url}`);
    this.name = "HttpError";
  }
}

export type GetJsonOptions = {
  fetch?: typeof fetch;
  limiter?: RateLimiter;
  sleep?: (ms: number) => Promise<void>;
  /** Total attempts, including the first. */
  maxAttempts?: number;
  /** Delay before the 2nd attempt. Doubles each retry. */
  baseDelayMs?: number;
  timeoutMs?: number;
};

/** Network errors, 5xx, 408 and 429 are retried. Other 4xx (such as 404) are not. */
function isRetryable(error: unknown): boolean {
  if (error instanceof HttpError) {
    return error.status >= 500 || error.status === 408 || error.status === 429;
  }
  return true;
}

/**
 * GET a URL and parse JSON. Every attempt goes through the rate limiter.
 * Retries with backoff (1 s, 2 s, ...). Throws the last error after the final
 * attempt, so callers can read `HttpError.status`.
 */
export async function getJson(url: string, options: GetJsonOptions = {}): Promise<unknown> {
  const {
    fetch: fetchImpl = fetch,
    limiter = defaultLimiter,
    sleep = realSleep,
    maxAttempts = 3,
    baseDelayMs = 1000,
    timeoutMs = 30_000,
  } = options;

  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await limiter(async () => {
        const response = await fetchImpl(url, {
          headers: { Accept: "application/json" },
          signal: AbortSignal.timeout(timeoutMs),
        });
        if (!response.ok) throw new HttpError(response.status, url);
        return (await response.json()) as unknown;
      });
    } catch (error) {
      lastError = error;
      if (!isRetryable(error) || attempt === maxAttempts) break;
      await sleep(baseDelayMs * 2 ** (attempt - 1));
    }
  }
  throw lastError;
}
