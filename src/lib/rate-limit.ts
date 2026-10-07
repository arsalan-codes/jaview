import { rateLimited } from "@/lib/errors";

/**
 * In-memory fixed-window rate limiter.
 *
 * Two usage patterns, because they protect against different things:
 *
 * - `enforceRateLimit()` — *every* request is an attempt, so it counts and
 *   throws in one step. Used by uploads and by the endpoints that send
 *   email, where simply making the request is the abuse vector.
 *
 * - `checkRateLimit()` + `recordRateLimitFailure()` — only *failed* attempts
 *   count. Login and registration must work this way: counting every request
 *   meant that a handful of successful logins shared between users behind one
 *   NAT address exhausted the budget and locked everybody out of the site —
 *   which is exactly the "cannot log in" symptom this exists to prevent.
 *
 * `checkRateLimit()` is read-only (it never creates a bucket), so probing an
 * endpoint that rejects a request does not itself grow the table.
 *
 * Good enough for a single-instance deployment. When scaling horizontally,
 * swap this module for a Redis-backed implementation — call sites do not
 * change (same key/limit/windowMs contract).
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

/** Returns the bucket only while it is still inside its window. */
function liveBucket(key: string, now: number): Bucket | undefined {
  const bucket = buckets.get(key);
  if (!bucket) return undefined;
  if (bucket.resetAt <= now) {
    buckets.delete(key);
    return undefined;
  }
  return bucket;
}

export type RateLimitResult = { remaining: number; resetAt: number };

/**
 * Throws RATE_LIMITED once `limit` failures have already been recorded for
 * `key` inside the current window. Counts nothing itself — call
 * `recordRateLimitFailure()` when the attempt actually fails.
 */
export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): RateLimitResult {
  const now = Date.now();
  sweep(now);

  const bucket = liveBucket(key, now);
  if (bucket && bucket.count >= limit) throw rateLimited();

  return {
    remaining: limit - (bucket?.count ?? 0),
    resetAt: bucket?.resetAt ?? now + windowMs,
  };
}

/** Count one failed attempt; throws RATE_LIMITED once the limit is passed. */
export function recordRateLimitFailure(
  key: string,
  limit: number,
  windowMs: number,
): RateLimitResult {
  const now = Date.now();
  sweep(now);

  const bucket = liveBucket(key, now) ?? { count: 0, resetAt: now + windowMs };
  bucket.count += 1;
  buckets.set(key, bucket);

  if (bucket.count > limit) throw rateLimited();
  return {
    remaining: Math.max(0, limit - bucket.count),
    resetAt: bucket.resetAt,
  };
}

/** Forget a bucket — used after a successful attempt proves legitimacy. */
export function clearRateLimit(key: string): void {
  buckets.delete(key);
}

/**
 * Throws RATE_LIMITED when the bucket for `key` is exhausted, counting this
 * request towards the limit. For endpoints where every request is an attempt.
 */
export function enforceRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): RateLimitResult {
  const now = Date.now();
  sweep(now);

  const existing = liveBucket(key, now);
  if (!existing) {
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
