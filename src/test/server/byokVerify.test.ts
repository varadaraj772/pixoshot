// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ cookie: '' }));

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => (name === 'pixoshot_byok' ? { value: state.cookie } : undefined),
  }),
}));

import { POST } from '../../app/api/byok/verify/route';
import { encryptByokPayload } from '../../app/lib/byokCookie';
import { resetRateLimits } from '../../server/rateLimit';

function verifyRequest(provider: string): Request {
  return new Request('http://localhost/api/byok/verify', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ provider }),
  });
}

describe('POST /api/byok/verify', () => {
  beforeEach(() => {
    resetRateLimits();
    state.cookie = encryptByokPayload({ openai: 'test-key', xai: 'xai-key', bfl: 'bfl-key' });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('reports a provider without a free key-check endpoint as unsupported', async () => {
    const response = await POST(verifyRequest('bfl'));
    expect(response.status).toBe(200);
    const body = (await response.json()) as { status: string };
    expect(body.status).toBe('unsupported');
  });

  it('marks an OpenAI key invalid on 401', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 401 })));
    const response = await POST(verifyRequest('openai'));
    const body = (await response.json()) as { status: string; detail: string };
    expect(body.status).toBe('invalid');
    expect(body.detail).toContain('rejected this key');
  });

  it('marks an OpenAI key valid on 200', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ data: [] }), { status: 200 })));
    const response = await POST(verifyRequest('openai'));
    const body = (await response.json()) as { status: string };
    expect(body.status).toBe('valid');
  });

  it('checks xAI against its own models endpoint', async () => {
    const fetchMock = vi.fn(async (_url: string) => new Response(JSON.stringify({ data: [] }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const response = await POST(verifyRequest('xai'));
    const body = (await response.json()) as { status: string };
    expect(body.status).toBe('valid');
    expect(fetchMock.mock.calls[0]?.[0]).toBe('https://api.x.ai/v1/models');
  });

  it('asks the user to save a key first', async () => {
    state.cookie = '';
    const response = await POST(verifyRequest('openai'));
    expect(response.status).toBe(400);
    const body = (await response.json()) as { detail: string };
    expect(body.detail).toContain('Save a key');
  });

  it('rejects an unknown provider', async () => {
    const response = await POST(verifyRequest('not-a-provider'));
    expect(response.status).toBe(400);
  });
});
