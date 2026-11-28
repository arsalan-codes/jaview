import { createHash } from "node:crypto";

import { rateLimited } from "@/lib/errors";

/**
 * Fixed-window rate limiting with an optional shared Upstash Redis backend.
 *
 * When UPSTASH_REDIS_REST_URL/TOKEN are set, every operation is atomic and
 * shared across serverless instances. Without them, local development uses
 * the in-memory fallback. Configure Upstash in production: memory is per
 * process and cannot enforce a global budget across multiple instances.
 */

type Bucket = { count: number; resetAt: number };
type RateLimitResult = { remaining: number; resetAt: number };
type RedisConfig = { url: string; token: string };

const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 10_000;

const READ_SCRIPT = `
local count = tonumber(redis.call('GET', KEYS[1]) or '0')
local ttl = redis.call('PTTL', KEYS[1])
return { count, ttl }
`;

const INCREMENT_SCRIPT = `
local count = redis.call('INCR', KEYS[1])
if count == 1 then
  redis.call('PEXPIRE', KEYS[1], ARGV[1])
end
local ttl = redis.call('PTTL', KEYS[1])
return { count, ttl }
`;

function redisConfig(): RedisConfig | null {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (Boolean(url) !== Boolean(token)) {
    throw new Error("Both UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN must be configured.");
  }
  return url && token ? { url: url.replace(/\/+$/, ""), token } : null;
}

function redisKey(key: string): string {
  // Do not store raw IPs, e-mail addresses or other caller identifiers in Redis.
  const digest = createHash("sha256").update(key).digest("hex");
  return `jaview:rate-limit:${digest}`;
}

async function redisCommand(config: RedisConfig, command: unknown[]): Promise<unknown> {
  const response = await fetch(`${config.url}/`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(command),
    signal: AbortSignal.timeout(5_000),
  });
  const payload = (await response.json().catch(() => null)) as
    | { result?: unknown; error?: string }
    | null;
  if (!response.ok || payload?.error) {
    throw new Error("The shared rate-limit store request failed.");
  }
  return payload?.result;
}

async function redisWindow(
  config: RedisConfig,
  key: string,
  script: string,
  windowMs?: number,
): Promise<{ count: number; ttl: number }> {
  const args: unknown[] = ["EVAL", script, "1", redisKey(key)];
  if (windowMs !== undefined) args.push(String(windowMs));
  const result = await redisCommand(config, args);
  if (!Array.isArray(result) || result.length < 2) {
    throw new Error("The shared rate-limit store returned an invalid result.");
  }
  const count = Number(result[0]);
  const ttl = Number(result[1]);
  if (!Number.isSafeInteger(count) || !Number.isFinite(ttl)) {
    throw new Error("The shared rate-limit store returned invalid counters.");
  }
  return { count, ttl };
}

function resetAt(ttl: number, windowMs: number): number {
  return Date.now() + (ttl >= 0 ? ttl : windowMs);
}

function sweep(now: number) {
  if (buckets.size < MAX_BUCKETS) return;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

function liveBucket(key: string, now: number): Bucket | undefined {
  const bucket = buckets.get(key);
  if (!bucket) return undefined;
  if (bucket.resetAt <= now) {
    buckets.delete(key);
    return undefined;
  }
  return bucket;
}

/** Check the current failure budget without consuming it. */
export async function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): Promise<RateLimitResult> {
  const config = redisConfig();
  if (config) {
    const current = await redisWindow(config, key, READ_SCRIPT);
    if (current.count >= limit) throw rateLimited();
    return {
      remaining: limit - current.count,
      resetAt: resetAt(current.ttl, windowMs),
    };
  }

  const now = Date.now();
  sweep(now);
  const bucket = liveBucket(key, now);
  if (bucket && bucket.count >= limit) throw rateLimited();
  return {
    remaining: limit - (bucket?.count ?? 0),
    resetAt: bucket?.resetAt ?? now + windowMs,
  };
}

/** Record one failed login attempt; allow up to limit attempts. */
export async function recordRateLimitFailure(
  key: string,
  limit: number,
  windowMs: number,
): Promise<RateLimitResult> {
  return incrementRateLimit(key, limit, windowMs);
}

/** Count every request for endpoints where the request itself is the abuse vector. */
export async function enforceRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): Promise<RateLimitResult> {
  return incrementRateLimit(key, limit, windowMs);
}

async function incrementRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): Promise<RateLimitResult> {
  const config = redisConfig();
  if (config) {
    const current = await redisWindow(config, key, INCREMENT_SCRIPT, windowMs);
    if (current.count > limit) throw rateLimited();
    return {
      remaining: Math.max(0, limit - current.count),
      resetAt: resetAt(current.ttl, windowMs),
    };
  }

  const now = Date.now();
  sweep(now);
  const bucket = liveBucket(key, now) ?? { count: 0, resetAt: now + windowMs };
  bucket.count += 1;
  buckets.set(key, bucket);
  if (bucket.count > limit) throw rateLimited();
  return { remaining: Math.max(0, limit - bucket.count), resetAt: bucket.resetAt };
}

/** Forget a bucket after a successful credential check. */
export async function clearRateLimit(key: string): Promise<void> {
  const config = redisConfig();
  if (config) {
    await redisCommand(config, ["DEL", redisKey(key)]);
    return;
  }
  buckets.delete(key);
}
