import { rateLimited } from "@/lib/errors";

/**
 * In-memory fixed-window rate limiter.
 *
 * Good enough for a single-instance deployment. When scaling horizontally,
 * swap this module for a Redis-backed implementation — call sites do not
 * change (same `enforceRateLimit(key, limit, windowMs)` contract).
 */

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 10_000;

function sweep(now: number) {
  if (buckets.size < MAX_BUCKETS) return;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

export type RateLimitResult = { remaining: number; resetAt: number };

/** Throws RATE_LIMITED when the bucket for `key` is exhausted. */
export function enforceRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): RateLimitResult {
  const now = Date.now();
  sweep(now);

  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    const bucket = { count: 1, resetAt: now + windowMs };
    buckets.set(key, bucket);
    return { remaining: limit - 1, resetAt: bucket.resetAt };
  }

  existing.count += 1;
  if (existing.count > limit) {
    throw rateLimited();
  }
  return { remaining: limit - existing.count, resetAt: existing.resetAt };
}
