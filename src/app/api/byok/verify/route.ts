import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import {
  BYOK_COOKIE_NAME,
  decryptByokPayload,
  isProviderId,
} from '../../../lib/byokCookie';
import {
  HttpError,
  errorResponse,
  serverApiKey,
} from '@/server/http';
import { clientIp, enforceRateLimit } from '@/server/rateLimit';
import type { ProviderId } from '@/types/providers';

export const runtime = 'nodejs';

type VerifyStatus = 'valid' | 'invalid' | 'unsupported' | 'error';

/**
 * Cheap, read-only auth checks. Providers without a documented free "who am I" call are
 * reported as unsupported rather than spending money on a generation just to test a key.
 */
const checkModelsEndpoint = async (url: string, apiKey: string, label: string): Promise<boolean> => {
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${apiKey}` },
    signal: AbortSignal.timeout(10_000),
  });
  if (response.status === 401 || response.status === 403) return false;
  if (!response.ok) throw new Error(`${label} answered HTTP ${response.status}`);
  return true;
};

const VERIFIERS: Partial<Record<ProviderId, (apiKey: string) => Promise<boolean>>> = {
  openai: (apiKey) => checkModelsEndpoint('https://api.openai.com/v1/models', apiKey, 'OpenAI'),
  xai: (apiKey) => checkModelsEndpoint('https://api.x.ai/v1/models', apiKey, 'xAI'),
  gemini: async (apiKey) => {
    const response = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1',
      {
        headers: { 'x-goog-api-key': apiKey },
        signal: AbortSignal.timeout(10_000),
      }
    );
    if (response.status === 401 || response.status === 403) return false;
    if (!response.ok) throw new Error(`Gemini answered HTTP ${response.status}`);
    return true;
  },
};

export async function POST(request: Request): Promise<NextResponse> {
  try {
    await enforceRateLimit(`byok-verify:${clientIp(request)}`, 20, 300);

    let body: unknown = {};
    try {
      body = await request.json();
    } catch {
      throw new HttpError(400, 'Invalid JSON body');
    }
    const record = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
    const provider = String(record.provider || '').trim().toLowerCase();
    if (!isProviderId(provider)) throw new HttpError(400, 'Unsupported provider');

    const store = await cookies();
    const payload = decryptByokPayload(store.get(BYOK_COOKIE_NAME)?.value || '');
    const apiKey = payload[provider] || serverApiKey(provider);
    if (!apiKey) throw new HttpError(400, 'Save a key for this provider before testing it.');

    const verifier = VERIFIERS[provider];
    if (!verifier) {
      return NextResponse.json({
        success: true,
        provider,
        status: 'unsupported' satisfies VerifyStatus,
        detail: 'This provider has no free key-check endpoint. The key is saved and will be checked on first use.',
      });
    }

    let status: VerifyStatus;
    let detail: string | undefined;
    try {
      status = (await verifier(apiKey)) ? 'valid' : 'invalid';
      if (status === 'invalid') detail = 'The provider rejected this key. Check for typos or revoked access.';
    } catch (error) {
      status = 'error';
      detail = error instanceof Error ? error.message : 'The provider did not answer the check.';
    }

    return NextResponse.json({ success: true, provider, status, detail });
  } catch (error) {
    return errorResponse(error);
  }
}
