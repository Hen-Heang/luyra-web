"use client";

import { useEffect } from "react";

// Mounted once in the root layout — registers public/sw.js for the whole
// app. Renders nothing.
export function PwaRegister() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    // Development only: sw.js serves /_next/static cache-first, and dev chunk
    // names are not content-hashed, so a registered worker would keep serving
    // code from before your last edit. Unregister any worker left from earlier.
    if (process.env.NODE_ENV !== "production") {
      void navigator.serviceWorker.getRegistrations().then((registrations) => registrations.forEach((r) => void r.unregister()));
      return;
    }
    navigator.serviceWorker.register("/sw.js").catch((error) => {
      console.error("[pwa] service worker registration failed", error);
    });
  }, []);

  return null;
}
