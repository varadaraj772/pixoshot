import type { NextConfig } from 'next';

const isProd = process.env.NODE_ENV === 'production';

// Public pages are statically prerendered, so they cannot carry a per-request nonce and
// keep 'unsafe-inline' for Next's bootstrap scripts. They hold no user input and no secrets.
// The app screens (/generate, /gallery, /settings) get a strict nonce CSP from src/proxy.ts.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProd ? '' : " 'unsafe-eval'"}`,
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

const securityHeaders = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  ...(isProd
    ? [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' }]
    : []),
];

const baseHeaders = securityHeaders.filter((h) => h.key !== 'Content-Security-Policy');

const nextConfig: NextConfig = {
  reactCompiler: true,
  async redirects() {
    return [
      { source: '/guides/nano-banana-3-harness', destination: '/nano-banana-3-harness', permanent: true },
      { source: '/guides/get-openai-api-key-gpt-image-1', destination: '/guides/get-openai-api-key-for-image-generation', permanent: true },
    ];
  },
  async headers() {
    return [
      { source: '/((?!generate|gallery|settings).*)', headers: securityHeaders },
      { source: '/:path(generate|gallery|settings)/:rest*', headers: baseHeaders },
      { source: '/:path(generate|gallery|settings)', headers: baseHeaders },
    ];
  },
};

export default nextConfig;
