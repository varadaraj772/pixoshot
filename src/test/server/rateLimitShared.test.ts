// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ limit: vi.fn() }));

vi.mock('@upstash/ratelimit', () => ({
  Ratelimit: class {
    limit = state.limit;
    static slidingWindow = () => ({});
  },
}));

vi.mock('@upstash/redis', () => ({
  Redis: { fromEnv: () => ({}) },
}));

import { enforceRateLimit, resetRateLimits } from '../../server/rateLimit';
import { HttpError } from '../../server/http';

const originalUrl = process.env.UPSTASH_REDIS_REST_URL;
const originalToken = process.env.UPSTASH_REDIS_REST_TOKEN;

describe('shared rate limiting', () => {
  beforeEach(() => {
    resetRateLimits();
    state.limit.mockReset();
    process.env.UPSTASH_REDIS_REST_URL = 'https://example.upstash.io';
    process.env.UPSTASH_REDIS_REST_TOKEN = 'test-token';
  });

  afterEach(() => {
    if (originalUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
    else process.env.UPSTASH_REDIS_REST_URL = originalUrl;
    if (originalToken === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN;
    else process.env.UPSTASH_REDIS_REST_TOKEN = originalToken;
    vi.restoreAllMocks();
  });

  it('uses the shared limiter when Redis is configured', async () => {
    state.limit.mockResolvedValue({ success: true, reset: Date.now() + 60_000 });
    await enforceRateLimit('shared:ip', 5, 60);
    expect(state.limit).toHaveBeenCalledWith('shared:ip');
  });

  it('throws 429 with a retry hint when the shared limiter rejects', async () => {
    state.limit.mockResolvedValue({ success: false, reset: Date.now() + 30_000 });
    try {
      await enforceRateLimit('shared:blocked', 5, 60);
      throw new Error('Expected the limiter to reject');
    } catch (error) {
      expect(error).toBeInstanceOf(HttpError);
      expect((error as HttpError).status).toBe(429);
      expect(Number((error as HttpError).extra.retry_after_seconds)).toBeGreaterThan(0);
    }
  });

  it('falls back to the in-memory limiter when Redis errors', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    state.limit.mockRejectedValue(new Error('Redis is down'));
    await enforceRateLimit('shared:fallback', 1, 60);
    await expect(enforceRateLimit('shared:fallback', 1, 60)).rejects.toBeInstanceOf(HttpError);
  });
});
