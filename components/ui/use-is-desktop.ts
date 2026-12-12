'use client';

import { useSyncExternalStore } from 'react';

const QUERY = '(min-width: 48rem)';

function subscribe(onChange: () => void) {
  const media = window.matchMedia(QUERY);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}

/**
 * Whether the `md` breakpoint applies. The server and the first client render
 * say false, so use it only for things that may switch after hydration, such
 * as view transition names, never for layout (use `md:` classes for that).
 */
export function useIsDesktop(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false
  );
}
