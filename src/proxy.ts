import { NextResponse, type NextRequest } from 'next/server';

/**
 * CSRF guard for the API. Browsers always send Origin on cross-site POSTs, so a
 * state-changing request whose Origin is not this site is rejected before it can
 * ride on the user's BYOK cookie.
 */
export function proxy(request: NextRequest): NextResponse {
  const method = request.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return NextResponse.next();

  const origin = request.headers.get('origin');
  const fetchSite = request.headers.get('sec-fetch-site');
  const crossSite = fetchSite === 'cross-site' || fetchSite === 'same-site';

  let originMismatch = false;
  if (origin) {
    try {
      originMismatch = new URL(origin).host !== request.headers.get('host');
    } catch {
      originMismatch = true;
    }
  }

  if (originMismatch || (!origin && crossSite)) {
    return NextResponse.json({ success: false, detail: 'Cross-origin requests are not allowed.' }, { status: 403 });
  }
  return NextResponse.next();
}

export const config = { matcher: '/api/:path*' };
