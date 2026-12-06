/**
 * Only allow relative in-app paths for post-action redirects (login
 * `callbackUrl`, "continue to this listing after signing in", etc.) — never
 * an absolute URL or a same-string-different-host trick (open-redirect
 * guard). Falls back to a safe default when the value doesn't look like an
 * in-app path.
 *
 * Browsers silently drop tab/newline/carriage-return characters, treat a
 * backslash the same as a forward slash, and resolve dot-segments, so
 * `/\\evil.com`, `/\t/evil.com` and `/..//evil.com` are all NAVIGATED as
 * `//evil.com` — another host — though none starts with `//`. So: refuse
 * backslashes and control characters outright, resolve the path with the URL
 * parser first, and check what it resolves to (also after decoding %-escapes
 * once, so `/%2e%2e//evil.com` is caught too). The ONE helper for every
 * "where to go next" address in the app (login/sign-up callbackUrl, form
 * redirectTo values, the Auth.js callback below).
 */
export function safePath(raw: unknown, fallback: string): string {
  const input = String(raw ?? "");
  // Decode once, only to look for tricks hidden behind %-escapes ("%2e%2e" is
  // "..", "%5c" a backslash). A value that can't be decoded is refused.
  let decoded: string;
  try {
    decoded = decodeURIComponent(input);
  } catch {
    return fallback;
  }
  if (!isCleanPath(input) || !isCleanPath(decoded)) return fallback;
  // An encoded slash, backslash or dot in the PATH part ("/en/%2F%2Fevil",
  // "/%2e%2e/x", or double-encoded "%252F") has no use in a real in-app address
  // and only lands on a broken or surprising page, so it is refused too. The
  // query string may still carry them ("?q=a%2Fb" is an ordinary search).
  if (ENCODED_PATH_TRICK.test(pathPart(input)) || ENCODED_PATH_TRICK.test(pathPart(decoded))) {
    return fallback;
  }

  // Resolve against a fixed dummy origin with the real URL parser — the way a
  // browser would — so dot-segments ("/..//evil", "/.//evil", "/x/..//evil")
  // are worked out BEFORE the check, not after. Both the raw and the decoded
  // form must stay on the dummy origin and resolve to a clean path.
  let result = "";
  for (const candidate of [input, decoded]) {
    let url: URL;
    try {
      url = new URL(candidate, DUMMY_ORIGIN);
    } catch {
      return fallback;
    }
    if (url.origin !== DUMMY_ORIGIN) return fallback;
    const rebuilt = `${url.pathname}${url.search}${url.hash}`;
    if (!isCleanPath(rebuilt)) return fallback;
    if (candidate === input) result = rebuilt;
  }
  // The answer is built only from the parsed pieces, then checked once more.
  return isCleanPath(result) ? result : fallback;
}

/** %-escapes for "/", "\\" and "." — never needed in an in-app path. */
const ENCODED_PATH_TRICK = /%(?:2f|5c|2e)/i;

/** The path part of an address: everything before the first "?" or "#". */
function pathPart(value: string): string {
  return value.split(/[?#]/, 1)[0];
}

/** A fixed, never-real origin used only to resolve paths with the URL parser. */
const DUMMY_ORIGIN = "http://safe-path.invalid";

/**
 * Exactly one leading "/", nothing that a browser would read as another host
 * ("//", "/\"), and no backslashes or control characters anywhere (browsers
 * drop tabs/newlines and treat "\\" as "/" — the classic bypasses).
 */
function isCleanPath(value: string): boolean {
  if (!value.startsWith("/")) return false;
  if (value.startsWith("//") || value.startsWith("/\\")) return false;
  return !/[\\\u0000-\u001f\u007f]/.test(value);
}

/**
 * Turn any post-login redirect target (the `callbackUrl` query param OR the
 * value stored in the `authjs.callback-url` cookie) into a SAFE, well-formed
 * absolute URL, and NEVER throw on a malformed value.
 *
 * Two things a bad value must not be able to do:
 *  1. Open-redirect: send the visitor to another host after login.
 *  2. Crash the request: a malformed string (no scheme, stray spaces, etc.)
 *     fed to `new URL(...)` without a base throws "Invalid URL", and that
 *     value can arrive from a poisoned `authjs.callback-url` cookie on EVERY
 *     page render — so a bad cookie must be treated as absent, not fatal.
 *
 * Rules:
 *  - A same-origin in-app path ("/properties/abc") → returned as `baseUrl` +
 *    that path (normalized by safePath, which also blocks the `//host` and
 *    backslash open-redirect tricks).
 *  - A genuine absolute URL on OUR OWN origin → kept, but returned as its
 *    NORMALIZED `.href` (never the raw input — see below). We parse it
 *    WITHOUT a base on purpose: with a base, a junk string resolves against
 *    baseUrl and would falsely look same-origin. Without a base, anything
 *    that isn't a real absolute URL throws and we fall back safely.
 *  - Anything else (foreign host, malformed, empty) → `baseUrl`.
 *
 * Because this always returns a valid absolute URL, Auth.js never stores a
 * malformed value back into the callback-url cookie, and a already-poisoned
 * cookie self-heals to `baseUrl` on the next request instead of 500-ing.
 *
 * Why `.href` and never the raw string: `new URL(s).origin` Unicode-
 * normalizes the host before comparing (e.g. a fullwidth/homoglyph "o"
 * collapses to a plain ASCII "o" under the URL parser's IDNA mapping), so a
 * homoglyph host can pass the `origin === baseUrl` check while the RAW
 * string `s` still contains the original non-ASCII character — in the host,
 * or anywhere else in the URL (an emoji in the path also passes, since only
 * the origin is compared). Handing that raw, non-Latin1 string to Auth.js
 * means it eventually lands in a cookie/header value, and Node's Headers
 * implementation throws a TypeError on any character above U+00FF, which
 * Auth.js turns into a generic error=Configuration 500. `.href` is always
 * the parsed, normalized, percent-encoded (therefore ASCII-safe) form of
 * the SAME URL, so returning it keeps the redirect working without ever
 * producing a value that can crash the response.
 */
export function safeRedirectUrl(raw: unknown, baseUrl: string): string {
  const relative = safePath(raw, "");
  if (relative) return `${baseUrl}${relative}`;

  const s = String(raw ?? "");
  try {
    const u = new URL(s);
    if (u.origin === baseUrl) return u.href;
  } catch {
    // Malformed value (poisoned cookie, junk param) — treat as absent.
  }
  return baseUrl;
}

/**
 * Is `value` a callback-url that Auth.js will accept without throwing? This
 * mirrors @auth/core's OWN `isValidHttpUrl` check, which runs on the
 * `authjs.callback-url` COOKIE on every single request: a relative in-app
 * path (resolved against our origin) or an absolute http(s) URL. Anything
 * else makes @auth/core throw `InvalidCallbackUrl`, which 500s every page
 * render — so the proxy uses this to strip a poisoned cookie before Auth.js
 * ever sees it. Kept here (pure) so it is unit-testable.
 */
export function isValidCallbackCookie(value: string, origin: string): boolean {
  if (!value) return false;
  try {
    const u = new URL(value, value.startsWith("/") ? origin : undefined);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}
