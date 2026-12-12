'use client';

import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

/**
 * True only after hydration. Use it to hide browser-only values (localStorage, media
 * queries) from the server snapshot and from the first client render, so React does not
 * report a hydration mismatch and no effect is needed to flip state.
 */
export const useIsHydrated = (): boolean =>
  useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  );
