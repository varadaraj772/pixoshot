import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import {
  ALLOWED_BYOK_PROVIDERS,
  BYOK_COOKIE_NAME,
  configuredMapFromPayload,
  decryptByokPayload,
  encryptByokPayload,
} from '../../lib/byokCookie';

const cookieOptions = () => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  path: '/',
  maxAge: 60 * 60 * 24 * 30,
});

export async function GET() {
  const store = await cookies();
  const raw = store.get(BYOK_COOKIE_NAME)?.value || '';
  const payload = decryptByokPayload(raw);
  return NextResponse.json({
    success: true,
    configured: configuredMapFromPayload(payload),
  });
}

export async function POST(request) {
  let body = {};
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ success: false, detail: 'Invalid JSON body' }, { status: 400 });
  }

  const provider = String(body?.provider || '').trim().toLowerCase();
  const apiKey = String(body?.apiKey || '').trim();
  if (!ALLOWED_BYOK_PROVIDERS.includes(provider)) {
    return NextResponse.json({ success: false, detail: 'Unsupported provider' }, { status: 400 });
  }
  if (!apiKey) {
    return NextResponse.json({ success: false, detail: 'API key is required' }, { status: 400 });
  }

  const store = await cookies();
  const current = decryptByokPayload(store.get(BYOK_COOKIE_NAME)?.value || '');
  const next = { ...current, [provider]: apiKey };
  const response = NextResponse.json({
    success: true,
    configured: configuredMapFromPayload(next),
  });
  response.cookies.set(BYOK_COOKIE_NAME, encryptByokPayload(next), cookieOptions());
  return response;
}

export async function DELETE(request) {
  let provider = '';
  try {
    const body = await request.json();
    provider = String(body?.provider || '').trim().toLowerCase();
  } catch {
    provider = '';
  }

  const store = await cookies();
  const current = decryptByokPayload(store.get(BYOK_COOKIE_NAME)?.value || '');
  const next = { ...current };
  if (provider && ALLOWED_BYOK_PROVIDERS.includes(provider)) {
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
    response.cookies.set(BYOK_COOKIE_NAME, encryptByokPayload(next), cookieOptions());
  }
  return response;
}
