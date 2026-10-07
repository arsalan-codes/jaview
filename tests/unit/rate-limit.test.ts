import { afterEach, describe, expect, it, vi } from "vitest";

import { getClientIp, rateLimitKey } from "@/lib/api";
import {
  checkRateLimit,
  clearRateLimit,
  enforceRateLimit,
  recordRateLimitFailure,
} from "@/lib/rate-limit";

const WINDOW = 60_000;

/** A request carrying only the forwarding headers under test. */
function forwarded(headers: Record<string, string>): Request {
  return new Request("http://localhost/api/thing", { headers });
}

describe("rate-limit", () => {
  it("checkRateLimit never consumes the budget", () => {
    const key = "t:check";

    // The login route checks on every request but only *records* a failure,
    // so merely asking must leave the bucket alone.
    for (let i = 0; i < 5; i++) checkRateLimit(key, 3, WINDOW);

    expect(() => checkRateLimit(key, 3, WINDOW)).not.toThrow();
  });

  it("records failures and blocks once the limit is reached", () => {
    const key = "t:failures";

    // Three wrong passwords are all allowed…
    expect(() => recordRateLimitFailure(key, 3, WINDOW)).not.toThrow();
    expect(() => recordRateLimitFailure(key, 3, WINDOW)).not.toThrow();
    expect(() => recordRateLimitFailure(key, 3, WINDOW)).not.toThrow();

    // …the fourth is refused, and the pre-flight check refuses it too.
    expect(() => recordRateLimitFailure(key, 3, WINDOW)).toThrow();
    expect(() => checkRateLimit(key, 3, WINDOW)).toThrow();
  });

  it("successful attempts leave the failure budget untouched", () => {
    const key = "t:mixed";

    // What the login route does after a valid credential. Ordinary traffic
    // must never be able to exhaust the budget — that was the bug that
    // locked shared-IP households out of the site.
    for (let i = 0; i < 50; i++) {
      checkRateLimit(key, 3, WINDOW);
      clearRateLimit(key);
    }

    expect(() => checkRateLimit(key, 3, WINDOW)).not.toThrow();

    // A single failure still has somewhere to land afterwards.
    expect(() => recordRateLimitFailure(key, 3, WINDOW)).not.toThrow();
    expect(() => checkRateLimit(key, 3, WINDOW)).not.toThrow();
  });

  it("enforceRateLimit counts every request", () => {
    const key = "t:every";

    enforceRateLimit(key, 2, WINDOW);
    enforceRateLimit(key, 2, WINDOW);
    expect(() => enforceRateLimit(key, 2, WINDOW)).toThrow();
  });

  it("clearRateLimit resets an exhausted bucket", () => {
    const key = "t:clear";

    recordRateLimitFailure(key, 2, WINDOW);
    recordRateLimitFailure(key, 2, WINDOW);
    expect(() => recordRateLimitFailure(key, 2, WINDOW)).toThrow();

    clearRateLimit(key);
    expect(() => checkRateLimit(key, 2, WINDOW)).not.toThrow();
  });

  it("forgets a bucket once its window has passed", () => {
    vi.useFakeTimers();
    try {
      const key = "t:expiry";

      recordRateLimitFailure(key, 1, WINDOW);
      expect(() => checkRateLimit(key, 1, WINDOW)).toThrow();

      vi.advanceTimersByTime(WINDOW + 1);
      expect(() => checkRateLimit(key, 1, WINDOW)).not.toThrow();
    } finally {
      vi.useRealTimers();
    }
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

    // The client wrote 1.2.3.4; our proxy appended what it actually saw.
    // Reading the leftmost value (the old behaviour) handed every caller a
    // fresh identity per request and defeated the limit entirely.
    expect(
      getClientIp(forwarded({ "x-forwarded-for": "1.2.3.4, 203.0.113.9" })),
    ).toBe("203.0.113.9");
  });

  it("counts hops in from the right for a longer proxy chain", () => {
    process.env.TRUSTED_PROXY_HOPS = "2";

    expect(
      getClientIp(
        forwarded({ "x-forwarded-for": "1.2.3.4, 5.6.7.8, 9.10.11.12" }),
      ),
    ).toBe("5.6.7.8");
  });

  it("ignores a forwarding header when no proxy is trusted", () => {
    process.env.TRUSTED_PROXY_HOPS = "0";

    // Directly exposed: the header is whatever the client sent, so it
    // cannot be used to key a per-client bucket.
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

    expect(getClientIp(forwarded({ "x-real-ip": "198.51.100.7" }))).toBe(
      "198.51.100.7",
    );
  });

  it("does not consult x-real-ip without a trusted proxy", () => {
    process.env.TRUSTED_PROXY_HOPS = "0";

    expect(getClientIp(forwarded({ "x-real-ip": "198.51.100.7" }))).toBeNull();
  });

  it("treats an unparseable hop count as the default", () => {
    process.env.TRUSTED_PROXY_HOPS = "not-a-number";

    expect(
      getClientIp(forwarded({ "x-forwarded-for": "1.2.3.4, 203.0.113.9" })),
    ).toBe("203.0.113.9");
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
    expect(
      rateLimitKey("login", forwarded({ "x-forwarded-for": "9.9.9.9" })),
    ).toBe("login:9.9.9.9");
  });
});
