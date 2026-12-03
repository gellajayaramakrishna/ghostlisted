import { describe, it, expect } from "vitest";
import { createRateLimiter } from "../collector/rateLimiter";

function setup() {
  let clock = 0;
  const sleeps: number[] = [];
  const limiter = createRateLimiter({
    now: () => clock,
    sleep: async (ms) => {
      sleeps.push(ms);
    },
  });
  return { limiter, sleeps, advance: (ms: number) => (clock += ms) };
}

describe("rate limiter (requirement 1.9)", () => {
  it("lets the first task start immediately", async () => {
    const { limiter, sleeps } = setup();
    await limiter(async () => 1);
    expect(sleeps).toEqual([]);
  });

  it("spaces concurrent tasks 500 ms apart, which is 2 per second", async () => {
    const { limiter, sleeps } = setup();
    await Promise.all([1, 2, 3, 4].map((n) => limiter(async () => n)));
    expect(sleeps).toEqual([500, 1000, 1500]);
  });

  it("waits the remaining time for a task right after another", async () => {
    const { limiter, sleeps, advance } = setup();
    await limiter(async () => 1);
    advance(200);
    await limiter(async () => 2);
    expect(sleeps).toEqual([300]);
  });

  it("does not wait when enough time has passed", async () => {
    const { limiter, sleeps, advance } = setup();
    await limiter(async () => 1);
    advance(2000);
    await limiter(async () => 2);
    expect(sleeps).toEqual([]);
  });

  it("returns the task's result and passes its errors through", async () => {
    const { limiter } = setup();
    expect(await limiter(async () => "ok")).toBe("ok");
    await expect(
      limiter(async () => {
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");
  });
});
