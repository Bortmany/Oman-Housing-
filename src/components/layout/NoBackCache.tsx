"use client";

import { useEffect } from "react";

// Private pages (account, favourites, admin, agency) must never come back
// from the browser's store after sign-out. Pressing Back can show a page
// without asking the server: from the in-memory back/forward cache, or from
// the browser's disk copy (the development server marks pages "no-cache",
// which browsers still reuse on Back; production marks them "no-store").
// So when a private page was reached by Back/Forward, ask the server whether
// this browser is still signed in; if not, reload — the server then sends the
// visitor to sign in. A signed-in visitor sees no difference.
async function reloadIfSignedOut() {
  try {
    const res = await fetch("/api/auth/session", { cache: "no-store", credentials: "same-origin" });
    const session: unknown = res.ok ? await res.json() : null;
    const signedIn = !!session && typeof session === "object" && "user" in session;
    if (!signedIn) window.location.reload();
  } catch {
    // Offline or the check failed: leave the page alone rather than loop.
  }
}

export function NoBackCache() {
  useEffect(() => {
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    if (nav?.type === "back_forward") void reloadIfSignedOut();
    const onShow = (event: PageTransitionEvent) => {
      if (event.persisted) void reloadIfSignedOut();
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);
  return null;
}
