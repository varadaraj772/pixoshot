export const getApiBaseUrl = (): string => {
  const fromEnv = process.env.NEXT_PUBLIC_API_BASE_URL?.trim();
  if (fromEnv) return fromEnv;

  // Same-origin proxy route (see next.config.ts). Keeping backend calls on the
  // same origin means Better Auth's httpOnly session cookie is sent with them.
  return '/api/backend';
};

export const getClientId = (): string => {
  if (typeof window === 'undefined') return '';
  let id = localStorage.getItem('pixoshot_client_id');
  if (!id) {
    id =
      'cli_' +
      Math.random().toString(36).substring(2, 15) +
      Math.random().toString(36).substring(2, 15);
    localStorage.setItem('pixoshot_client_id', id);
  }
  return id;
};
