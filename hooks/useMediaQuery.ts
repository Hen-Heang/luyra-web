"use client";

import { useSyncExternalStore } from "react";

/**
 * Whether a CSS media query matches. Server render and hydration use
 * `serverValue`, then the real answer takes over without a mismatch warning.
 */
export function useMediaQuery(query: string, serverValue = false): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => serverValue
  );
}

/** Tablet and up (768px), the width at which sheets become side drawers. */
export function useIsTabletUp(): boolean {
  return useMediaQuery("(min-width: 768px)");
}
