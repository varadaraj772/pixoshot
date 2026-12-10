import { NextResponse, type NextRequest } from 'next/server';

const isProd = process.env.NODE_ENV === 'production';

/** Strict, nonce-based CSP for the app screens that can use the BYOK cookie. */
function appCsp(nonce: string): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isProd ? '' : " 'unsafe-eval'"}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self' data: blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(isProd ? ['upgrade-insecure-requests'] : []),
  ].join('; ');
}

/** CSRF guard: a state-changing API request must come from this site. */
function rejectCrossOrigin(request: NextRequest): NextResponse | null {
  const method = request.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return null;

  const origin = request.headers.get('origin');
  const fetchSite = request.headers.get('sec-fetch-site');
  let mismatch = false;
  if (origin) {
    try {
      mismatch = new URL(origin).host !== request.headers.get('host');
    } catch {
      mismatch = true;
    }
  } else if (fetchSite === 'cross-site' || fetchSite === 'same-site') {
    mismatch = true;
  }
  return mismatch
    ? NextResponse.json({ success: false, detail: 'Cross-origin requests are not allowed.' }, { status: 403 })
    : null;
}

export function proxy(request: NextRequest): NextResponse {
  if (request.nextUrl.pathname.startsWith('/api/')) {
    return rejectCrossOrigin(request) ?? NextResponse.next();
  }

  // App screens: per-request nonce, so injected inline scripts cannot run.
  const nonce = btoa(crypto.randomUUID());
  const csp = appCsp(nonce);
  const headers = new Headers(request.headers);
  headers.set('x-nonce', nonce);
  headers.set('Content-Security-Policy', csp);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set('Content-Security-Policy', csp);
  return response;
}

export const config = {
  matcher: ['/api/:path*', '/generate/:path*', '/gallery/:path*', '/settings/:path*'],
};
