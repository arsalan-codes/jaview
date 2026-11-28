import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getClientIp, rateLimitKey } from "@/lib/api";
import {
  checkRateLimit,
  clearRateLimit,
  enforceRateLimit,
  recordRateLimitFailure,
} from "@/lib/rate-limit";

const WINDOW = 60_000;
const originalRedisUrl = process.env.UPSTASH_REDIS_REST_URL;
const originalRedisToken = process.env.UPSTASH_REDIS_REST_TOKEN;

function forwarded(headers: Record<string, string>): Request {
  return new Request("http://localhost/api/thing", { headers });
}

beforeEach(() => {
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  vi.unstubAllGlobals();
});

afterEach(() => {
  if (originalRedisUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
  else process.env.UPSTASH_REDIS_REST_URL = originalRedisUrl;
  if (originalRedisToken === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN;
  else process.env.UPSTASH_REDIS_REST_TOKEN = originalRedisToken;
  vi.unstubAllGlobals();
});

describe("rate-limit in-memory fallback", () => {
  it("checkRateLimit never consumes the budget", async () => {
    const key = "t:check";
    for (let i = 0; i < 5; i++) await checkRateLimit(key, 3, WINDOW);
    await expect(checkRateLimit(key, 3, WINDOW)).resolves.toMatchObject({ remaining: 3 });
  });

  it("records failures and blocks once the limit is reached", async () => {
    const key = "t:failures";
    await expect(recordRateLimitFailure(key, 3, WINDOW)).resolves.toBeDefined();
    await expect(recordRateLimitFailure(key, 3, WINDOW)).resolves.toBeDefined();
    await expect(recordRateLimitFailure(key, 3, WINDOW)).resolves.toBeDefined();
    await expect(recordRateLimitFailure(key, 3, WINDOW)).rejects.toThrow();
    await expect(checkRateLimit(key, 3, WINDOW)).rejects.toThrow();
  });

  it("successful attempts leave the failure budget untouched", async () => {
    const key = "t:mixed";
    for (let i = 0; i < 50; i++) {
      await checkRateLimit(key, 3, WINDOW);
      await clearRateLimit(key);
    }
    await expect(checkRateLimit(key, 3, WINDOW)).resolves.toBeDefined();
    await expect(recordRateLimitFailure(key, 3, WINDOW)).resolves.toBeDefined();
    await expect(checkRateLimit(key, 3, WINDOW)).resolves.toBeDefined();
  });

  it("enforceRateLimit counts every request", async () => {
    const key = "t:every";
    await enforceRateLimit(key, 2, WINDOW);
    await enforceRateLimit(key, 2, WINDOW);
    await expect(enforceRateLimit(key, 2, WINDOW)).rejects.toThrow();
  });

  it("clearRateLimit resets an exhausted bucket", async () => {
    const key = "t:clear";
    await recordRateLimitFailure(key, 2, WINDOW);
    await recordRateLimitFailure(key, 2, WINDOW);
    await expect(recordRateLimitFailure(key, 2, WINDOW)).rejects.toThrow();
    await clearRateLimit(key);
    await expect(checkRateLimit(key, 2, WINDOW)).resolves.toBeDefined();
  });

  it("forgets a bucket once its window has passed", async () => {
    vi.useFakeTimers();
    try {
      const key = "t:expiry";
      await recordRateLimitFailure(key, 1, WINDOW);
      await expect(checkRateLimit(key, 1, WINDOW)).rejects.toThrow();
      vi.advanceTimersByTime(WINDOW + 1);
      await expect(checkRateLimit(key, 1, WINDOW)).resolves.toBeDefined();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("rate-limit Upstash shared backend", () => {
  beforeEach(() => {
    process.env.UPSTASH_REDIS_REST_URL = "https://redis.example.com";
    process.env.UPSTASH_REDIS_REST_TOKEN = "test-redis-token";
  });

  it("uses an atomic Redis script and hashes client identifiers", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ result: [2, 30_000] }), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await checkRateLimit("login:203.0.113.7", 10, WINDOW);
    expect(result).toMatchObject({ remaining: 8 });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://redis.example.com/");
    expect(new Headers(init.headers).get("authorization")).toBe("Bearer test-redis-token");
    const command = JSON.parse(String(init.body)) as unknown[];
    expect(command[0]).toBe("EVAL");
    expect(command[3]).not.toBe("login:203.0.113.7");
    expect(String(command[3])).toMatch(/^jaview:rate-limit:[a-f0-9]{64}$/);
  });

  it("increments atomically for a failed login", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ result: [3, 60_000] }), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);
    await expect(recordRateLimitFailure("login:ip", 3, WINDOW)).resolves.toMatchObject({ remaining: 0 });
    const command = JSON.parse(String((fetchMock.mock.calls[0] as [string, RequestInit])[1].body)) as unknown[];
    expect(String(command[1])).toContain("INCR");
    expect(command.slice(4)).toEqual([String(WINDOW)]);
  });

  it("fails closed when the Redis service is unavailable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network down")));
    await expect(enforceRateLimit("register:ip", 5, WINDOW)).rejects.toThrow("network down");
  });

  it("rejects partial Redis configuration", async () => {
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    await expect(checkRateLimit("login:ip", 5, WINDOW)).rejects.toThrow(/Both UPSTASH/);
  });
});

describe("getClientIp", () => {
  const originalHops = process.env.TRUSTED_PROXY_HOPS;
  afterEach(() => {
    if (originalHops === undefined) delete process.env.TRUSTED_PROXY_HOPS;
    else process.env.TRUSTED_PROXY_HOPS = originalHops;
  });

  it("takes the rightmost hop, which the proxy appended", () => {
    process.env.TRUSTED_PROXY_HOPS = "1";
    expect(getClientIp(forwarded({ "x-forwarded-for": "1.2.3.4, 203.0.113.9" }))).toBe("203.0.113.9");
  });
  it("counts hops in from the right for a longer proxy chain", () => {
    process.env.TRUSTED_PROXY_HOPS = "2";
    expect(getClientIp(forwarded({ "x-forwarded-for": "1.2.3.4, 5.6.7.8, 9.10.11.12" }))).toBe("5.6.7.8");
  });
  it("ignores a forwarding header when no proxy is trusted", () => {
    process.env.TRUSTED_PROXY_HOPS = "0";
    expect(getClientIp(forwarded({ "x-forwarded-for": "1.2.3.4" }))).toBeNull();
  });
  it("returns null with no forwarding header", () => {
    process.env.TRUSTED_PROXY_HOPS = "1";
    expect(getClientIp(forwarded({}))).toBeNull();
  });
  it("returns null for an empty forwarding header", () => {
    process.env.TRUSTED_PROXY_HOPS = "1";
    expect(getClientIp(forwarded({ "x-forwarded-for": "  " }))).toBeNull();
  });
  it("falls back to the proxy's x-real-ip", () => {
    process.env.TRUSTED_PROXY_HOPS = "1";
    expect(getClientIp(forwarded({ "x-real-ip": "198.51.100.7" }))).toBe("198.51.100.7");
  });
  it("does not consult x-real-ip without a trusted proxy", () => {
    process.env.TRUSTED_PROXY_HOPS = "0";
    expect(getClientIp(forwarded({ "x-real-ip": "198.51.100.7" }))).toBeNull();
  });
  it("treats an unparseable hop count as the default", () => {
    process.env.TRUSTED_PROXY_HOPS = "not-a-number";
    expect(getClientIp(forwarded({ "x-forwarded-for": "1.2.3.4, 203.0.113.9" }))).toBe("203.0.113.9");
  });
});

describe("rateLimitKey", () => {
  const originalHops = process.env.TRUSTED_PROXY_HOPS;
  afterEach(() => {
    if (originalHops === undefined) delete process.env.TRUSTED_PROXY_HOPS;
    else process.env.TRUSTED_PROXY_HOPS = originalHops;
  });

  it("scopes the key by the identified client", () => {
    process.env.TRUSTED_PROXY_HOPS = "1";
    expect(rateLimitKey("login", forwarded({}))).toBe("login:unknown");
    expect(rateLimitKey("login", forwarded({ "x-forwarded-for": "9.9.9.9" }))).toBe("login:9.9.9.9");
  });
});
