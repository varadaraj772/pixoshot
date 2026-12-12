'use client';

import { useEffect, useMemo } from 'react';

/** Creates and revokes an object URL for a Blob, so components never leak one. */
export const useObjectUrl = (blob: Blob | null | undefined): string | null => {
  const url = useMemo(() => (blob ? URL.createObjectURL(blob) : null), [blob]);
  useEffect(() => {
    if (!url) return undefined;
    return () => {
      // Revoking in the same tick as unmount can abort an in-flight image load and log
      // ERR_FILE_NOT_FOUND. A short delay lets the browser settle.
      window.setTimeout(() => {
        if (typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(url);
      }, 500);
    };
  }, [url]);
  return url;
};
