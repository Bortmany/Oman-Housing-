"use client";

import { THEME_INIT_SCRIPT } from "./theme";

/**
 * The pre-paint script: applies the saved light/dark choice before the first
 * paint (so a dark-mode visitor never sees a white flash) and adds the `js`
 * class that scroll-reveal content waits for.
 *
 * In the page the server sends, it is an ordinary script and runs at once.
 * Next.js builds not-found (404) pages in the browser instead, and a script
 * the browser builds that way never runs — React then warns "Encountered a
 * script tag" (the dev "1 Issue" badge). So when the browser builds it, it is
 * marked as plain data (`text/plain`): same result, no warning. On normal
 * pages the script has already run before React takes over, and
 * suppressHydrationWarning covers the one attribute that differs.
 */
export function ThemeInitScript() {
  const builtInBrowser = typeof window !== "undefined";
  return (
    <script
      type={builtInBrowser ? "text/plain" : undefined}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }}
    />
  );
}
