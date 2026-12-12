import { HttpError } from './http';

interface RateBucket {
  times: number[];
  lastSeen: number;
}

const rateBuckets = new Map<string, RateBucket>();
const MAX_RATE_BUCKETS = 5000;
const STALE_BUCKET_SECONDS = 60 * 60;

function sweepRateBuckets(now: number): void {
  for (const [key, bucket] of rateBuckets) {
    if (now - bucket.lastSeen > STALE_BUCKET_SECONDS) rateBuckets.delete(key);
  }
  if (rateBuckets.size > MAX_RATE_BUCKETS) {
    const oldest = [...rateBuckets.entries()]
      .sort((a, b) => a[1].lastSeen - b[1].lastSeen)
      .slice(0, Math.ceil(rateBuckets.size / 4));
    for (const [key] of oldest) rateBuckets.delete(key);
  }
}

function rateLimitError(retryAfterSeconds: number): HttpError {
  return new HttpError(429, 'Too many requests. Please wait a moment and try again.', {
    retry_after_seconds: Math.max(1, Math.ceil(retryAfterSeconds)),
  });
}

/** Fixed-window limiter kept in process memory. Used when no shared Redis is configured. */
function enforceMemoryLimit(key: string, limit: number, windowSeconds: number): void {
  const now = Date.now() / 1000;
  let bucket = rateBuckets.get(key);
  if (!bucket) {
    if (rateBuckets.size >= MAX_RATE_BUCKETS) sweepRateBuckets(now);
    bucket = { times: [], lastSeen: now };
    rateBuckets.set(key, bucket);
  }
  bucket.times = bucket.times.filter((time) => time >= now - windowSeconds);
  bucket.lastSeen = now;
  if (bucket.times.length >= limit) {
    throw rateLimitError(windowSeconds - (now - (bucket.times[0] ?? now)));
  }
  bucket.times.push(now);
}

type SharedLimiter = import('@upstash/ratelimit').Ratelimit;
const sharedLimiters = new Map<string, SharedLimiter>();

function sharedBackendConfigured(): boolean {
  return Boolean(
    (process.env.UPSTASH_REDIS_REST_URL || '').trim() &&
      (process.env.UPSTASH_REDIS_REST_TOKEN || '').trim()
  );
}

async function getSharedLimiter(limit: number, windowSeconds: number): Promise<SharedLimiter> {
  const cacheKey = `${limit}:${windowSeconds}`;
  const existing = sharedLimiters.get(cacheKey);
  if (existing) return existing;

  const [{ Ratelimit }, { Redis }] = await Promise.all([
    import('@upstash/ratelimit'),
    import('@upstash/redis'),
  ]);
  const limiter = new Ratelimit({
    redis: Redis.fromEnv(),
    limiter: Ratelimit.slidingWindow(limit, `${windowSeconds} s`),
    analytics: false,
    prefix: 'pixoshot:ratelimit',
    timeout: 1500,
  });
  sharedLimiters.set(cacheKey, limiter);
  return limiter;
}

/**
 * Enforce a fixed-window limit per key.
 *
 * With `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` set, counters are shared
 * across instances. Without them, the limit is per process. A Redis outage falls back to
 * the in-memory limiter rather than failing requests.
 */
export async function enforceRateLimit(
  key: string,
  limit: number,
  windowSeconds: number
): Promise<void> {
  if (sharedBackendConfigured()) {
    try {
      const limiter = await getSharedLimiter(limit, windowSeconds);
      const result = await limiter.limit(key);
      if (!result.success) {
        throw rateLimitError((result.reset - Date.now()) / 1000);
      }
      return;
    } catch (error) {
      if (error instanceof HttpError) throw error;
      console.error('Shared rate limit check failed; using the in-memory fallback.', error);
    }
  }
  enforceMemoryLimit(key, limit, windowSeconds);
}

/** Test helper: clear every in-process bucket. Shared Redis counters are untouched. */
export function resetRateLimits(): void {
  rateBuckets.clear();
  sharedLimiters.clear();
}

/**
 * Client address for rate limiting.
 *
 * Behind a trusted proxy (`TRUST_PROXY=1`, or Vercel), the first `X-Forwarded-For` hop is the
 * client. Otherwise the last hop is used: a client can prepend a fake value, but the nearest
 * proxy appends the address it saw. With no proxy headers all direct callers share one bucket.
 */
export function clientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for') || '';
  const hops = forwarded
    .split(',')
    .map((hop) => hop.trim())
    .filter(Boolean);
  const trustProxy =
    ['1', 'true', 'yes', 'on'].includes((process.env.TRUST_PROXY ?? '').toLowerCase()) ||
    Boolean(process.env.VERCEL);
  const ip = trustProxy ? hops[0] : hops[hops.length - 1];
  return ip || request.headers.get('x-real-ip')?.trim() || 'direct';
}
