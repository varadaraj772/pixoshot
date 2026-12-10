export const getApiBaseUrl = (): string => {
  // API routes live in this Next.js app, so calls are same-origin.
  return '';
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
