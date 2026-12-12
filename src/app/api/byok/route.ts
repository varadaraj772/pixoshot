import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import {
  ALLOWED_BYOK_PROVIDERS,
  BYOK_COOKIE_NAME,
  configuredMapFromPayload,
  decryptByokPayload,
  encryptByokPayload,
  isByokCookieTooLarge,
  isProviderId,
  MAX_BYOK_COOKIE_BYTES,
} from '../../lib/byokCookie';
import { needsEndpoint, packCredential, validateEndpoint } from '@/server/adapters/endpoint';

const cookieOptions = () => ({
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  path: '/',
  maxAge: 60 * 60 * 24 * 30,
});

export async function GET(): Promise<NextResponse> {
  const store = await cookies();
  const raw = store.get(BYOK_COOKIE_NAME)?.value || '';
  const payload = decryptByokPayload(raw);
  return NextResponse.json({
    success: true,
    configured: configuredMapFromPayload(payload),
  });
}

export async function POST(request: Request): Promise<NextResponse> {
  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ success: false, detail: 'Invalid JSON body' }, { status: 400 });
  }

  const record = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
  const provider = String(record.provider || '').trim().toLowerCase();
  const apiKey = String(record.apiKey || '').trim();
  if (!isProviderId(provider)) {
    return NextResponse.json({ success: false, detail: 'Unsupported provider' }, { status: 400 });
  }
  if (!apiKey) {
    return NextResponse.json({ success: false, detail: 'API key is required' }, { status: 400 });
  }

  let stored = apiKey;
  if (needsEndpoint(provider)) {
    try {
      stored = packCredential(validateEndpoint(provider, String(record.endpoint || '')), apiKey);
    } catch (error) {
      return NextResponse.json({ success: false, detail: error instanceof Error ? error.message : 'Invalid endpoint' }, { status: 400 });
    }
  }

  const store = await cookies();
  const current = decryptByokPayload(store.get(BYOK_COOKIE_NAME)?.value || '');
  const next = { ...current, [provider]: stored };
  const encrypted = encryptByokPayload(next);
  if (isByokCookieTooLarge(encrypted)) {
    return NextResponse.json(
      {
        success: false,
        detail: `All saved keys together exceed the ${MAX_BYOK_COOKIE_BYTES}-byte browser cookie limit. Remove a provider key you no longer use, then try again.`,
      },
      { status: 413 }
    );
  }
  const response = NextResponse.json({
    success: true,
    configured: configuredMapFromPayload(next),
  });
  response.cookies.set(BYOK_COOKIE_NAME, encrypted, cookieOptions());
  return response;
}

export async function DELETE(request: Request): Promise<NextResponse> {
  let provider = '';
  try {
    const body: unknown = await request.json();
    const record = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
    provider = String(record.provider || '').trim().toLowerCase();
  } catch {
    provider = '';
  }

  const store = await cookies();
  const current = decryptByokPayload(store.get(BYOK_COOKIE_NAME)?.value || '');
  const next = { ...current };
  if (provider && isProviderId(provider)) {
    delete next[provider];
  } else {
    for (const item of ALLOWED_BYOK_PROVIDERS) delete next[item];
  }

  const hasAny = ALLOWED_BYOK_PROVIDERS.some((item) => Boolean(next[item]));
  const response = NextResponse.json({
    success: true,
    configured: configuredMapFromPayload(next),
  });
  if (!hasAny) {
    response.cookies.delete(BYOK_COOKIE_NAME);
  } else {
    const encrypted = encryptByokPayload(next);
    if (isByokCookieTooLarge(encrypted)) {
      return NextResponse.json(
        {
          success: false,
          detail: `The remaining keys exceed the ${MAX_BYOK_COOKIE_BYTES}-byte browser cookie limit. Remove another provider key.`,
        },
        { status: 413 }
      );
    }
    response.cookies.set(BYOK_COOKIE_NAME, encrypted, cookieOptions());
  }
  return response;
}
