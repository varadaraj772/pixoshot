'use client';

import { useCallback, useSyncExternalStore } from 'react';

const subscribeToQuery = (query: string) => (onChange: () => void) => {
  const media = window.matchMedia(query);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
};

/**
 * Media query state via an external store, so components do not need to set state from
 * an effect. The server snapshot keeps the desktop layout during SSR and hydration.
 */
export const useMediaQuery = (query: string, serverValue = false): boolean => {
  const subscribe = useCallback((onChange: () => void) => subscribeToQuery(query)(onChange), [query]);
  const getSnapshot = useCallback(() => window.matchMedia(query).matches, [query]);
  return useSyncExternalStore(subscribe, getSnapshot, () => serverValue);
};
