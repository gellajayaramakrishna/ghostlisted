import { describe, it, expect, vi } from "vitest";
import { HttpError, getJson } from "../collector/http";
import type { RateLimiter } from "../collector/rateLimiter";

const URL_ = "https://example.test/api";
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function setup(responses: Array<Response | Error>) {
  const queue = [...responses];
  const fetchStub = vi.fn(async () => {
    const next = queue.shift();
    if (next === undefined) throw new Error("no more stubbed responses");
    if (next instanceof Error) throw next;
    return next;
  });
  const sleeps: number[] = [];
  const limiterCalls = { count: 0 };
  const limiter: RateLimiter = async (task) => {
    limiterCalls.count++;
    return task();
  };
  const options = {
    fetch: fetchStub as unknown as typeof fetch,
    limiter,
    sleep: async (ms: number) => {
      sleeps.push(ms);
    },
  };
  return { fetchStub, sleeps, limiterCalls, options };
}

describe("getJson (requirement 1.10)", () => {
  it("returns parsed JSON on success with one request and no sleep", async () => {
    const { options, fetchStub, sleeps } = setup([json({ ok: true })]);
    await expect(getJson(URL_, options)).resolves.toEqual({ ok: true });
    expect(fetchStub).toHaveBeenCalledTimes(1);
    expect(sleeps).toEqual([]);
  });

  it("retries after a 500 and then succeeds, backing off 1 s", async () => {
    const { options, fetchStub, sleeps } = setup([json({}, 500), json({ n: 2 })]);
    await expect(getJson(URL_, options)).resolves.toEqual({ n: 2 });
    expect(fetchStub).toHaveBeenCalledTimes(2);
    expect(sleeps).toEqual([1000]);
  });

  it("retries after a network error", async () => {
    const { options, fetchStub } = setup([new TypeError("fetch failed"), json({ n: 1 })]);
    await expect(getJson(URL_, options)).resolves.toEqual({ n: 1 });
    expect(fetchStub).toHaveBeenCalledTimes(2);
  });

  it("retries a 429", async () => {
    const { options, fetchStub } = setup([json({}, 429), json({ n: 1 })]);
    await expect(getJson(URL_, options)).resolves.toEqual({ n: 1 });
    expect(fetchStub).toHaveBeenCalledTimes(2);
  });

  it("gives up after 3 failed attempts with backoff of 1 s then 2 s", async () => {
    const { options, fetchStub, sleeps } = setup([json({}, 500), json({}, 503), json({}, 500)]);
    const error = await getJson(URL_, options).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(HttpError);
    expect((error as HttpError).status).toBe(500);
    expect(fetchStub).toHaveBeenCalledTimes(3);
    expect(sleeps).toEqual([1000, 2000]);
  });

  it("does not retry a 404 and exposes the status", async () => {
    const { options, fetchStub, sleeps } = setup([json({}, 404)]);
    const error = await getJson(URL_, options).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(HttpError);
    expect((error as HttpError).status).toBe(404);
    expect(fetchStub).toHaveBeenCalledTimes(1);
    expect(sleeps).toEqual([]);
  });

  it("does not retry other 4xx errors", async () => {
    const { options, fetchStub } = setup([json({}, 403)]);
    await expect(getJson(URL_, options)).rejects.toBeInstanceOf(HttpError);
    expect(fetchStub).toHaveBeenCalledTimes(1);
  });

  it("sends every attempt through the rate limiter", async () => {
    const { options, limiterCalls } = setup([json({}, 500), json({}, 500), json({ n: 3 })]);
    await getJson(URL_, options);
    expect(limiterCalls.count).toBe(3);
  });

  it("honors a custom attempt count", async () => {
    const { options, fetchStub } = setup([json({}, 500), json({}, 500)]);
    await expect(getJson(URL_, { ...options, maxAttempts: 2 })).rejects.toBeInstanceOf(HttpError);
    expect(fetchStub).toHaveBeenCalledTimes(2);
  });
});
