// Route-group access gate — the code the Next 16 middleware (src/proxy.ts)
// uses to STOP a request to the (admin)/(agency) route groups before any
// Server Component renders or streams.
//
// Why this exists (the pentest finding it fixes): in the App Router a group
// layout and its child page render IN PARALLEL. The (admin) layout calling
// `redirect()` sets a 307, but each admin page's Server Component still runs
// its DB query and flushes the rendered admin data INTO that same 307 body —
// so `curl` (no cookie) got a 307→/login whose body still contained every
// agency's buyer PII. A layout redirect cannot protect data. The middleware
// gate here refuses the request outright (empty redirect body) before the
// page can render, and per-page `enforceAdminPage()` is the defense-in-depth.
//
// Pure + free of app/next imports on purpose, so it unit-tests directly under
// `tsx` (same split as clientIp.ts / anonId.ts — tsx does not resolve the
// `@/` path alias). The locale list mirrors src/i18n/routing.ts; keep the two
// in sync (there are only ever these two).

import { safePath } from "./safePath";

export type GateSegment = "admin" | "agency" | "signedIn" | null;

/**
 * allow = carry on. redirect = send the caller away BEFORE anything renders:
 * `signIn` to that locale's sign-in page (with `callbackUrl`, the page they
 * asked for, so they come straight back), `noAccess` to the plain "you don't
 * have access to this page" screen for a signed-in account of the wrong kind.
 */
export type GateDecision =
  | { action: "allow" }
  | {
      action: "redirect";
      locale: string;
      reason: "signIn" | "noAccess";
      /** Same-site path without the locale prefix (signIn only), e.g. "/favorites". */
      callbackUrl?: string;
    };

const LOCALES: readonly string[] = ["en", "ar"];
const DEFAULT_LOCALE = "en";

function isLocale(value: string | undefined): boolean {
  return value !== undefined && LOCALES.includes(value);
}

/**
 * Which protected route group a pathname belongs to, looking at the first
 * segment after an optional `/en` or `/ar` locale prefix. Returns null for
 * every public path. Handles both the locale-prefixed form the app uses
 * (`/en/admin/inquiries`) and the bare form the middleware may see before
 * next-intl adds the prefix (`/admin/inquiries`).
 */
export function protectedSegment(pathname: string): GateSegment {
  const parts = pathname.split("/").filter(Boolean);
  const idx = isLocale(parts[0]) ? 1 : 0;
  const seg = parts[idx];
  if (seg === "admin") return "admin";
  if (seg === "agency") return "agency";
  if (seg !== undefined && SIGNED_IN_SEGMENTS.includes(seg)) return "signedIn";
  return null;
}

/** The (app) route group: any signed-in account, whatever its role. */
const SIGNED_IN_SEGMENTS: readonly string[] = ["account", "favorites", "feature"];

/**
 * The address to come back to after signing in: the requested path with its
 * locale prefix taken off (the sign-in page adds the current locale back), and
 * the query kept. Only ever a same-site path.
 */
export function callbackPath(pathname: string, search = ""): string {
  const parts = pathname.split("/").filter(Boolean);
  const rest = isLocale(parts[0]) ? parts.slice(1) : parts;
  const path = `/${rest.join("/")}`;
  return search && search !== "?" ? `${path}${search.startsWith("?") ? search : `?${search}`}` : path;
}

/**
 * The page to open after a successful sign-in, from the `callbackUrl` the
 * sign-in page was given: a same-site path only (never another host, never
 * the sign-in or sign-up pages themselves), with any locale prefix removed
 * because the app's router adds the current one. Null = land by role.
 */
export function signInReturnPath(raw: string | null | undefined): string | null {
  // The one shared address check (decode once, resolve with the URL parser,
  // same origin only, rebuilt from the parsed parts, re-checked).
  const s = safePath(raw, "");
  if (!s) return null;
  const q = s.search(/[?#]/);
  const path = q === -1 ? s : s.slice(0, q);
  const tail = q === -1 ? "" : s.slice(q);
  const bare = callbackPath(path);
  if (bare === "/login" || bare === "/register" || bare.startsWith("/login/") || bare.startsWith("/register/")) {
    return null;
  }
  return `${bare}${tail}`;
}

/** The locale to bounce an unauthorized visitor to, read off the path. */
export function localeFromPath(pathname: string): string {
  const first = pathname.split("/").filter(Boolean)[0];
  return isLocale(first) ? (first as string) : DEFAULT_LOCALE;
}

/**
 * Decide allow/redirect for a request, given the role on the caller's session
 * token (or null when unauthenticated). Admin pages need ADMIN; agency pages
 * need AGENCY (matching each group's layout); account pages need any
 * signed-in account. Signed out = sign in and come back; signed in with the
 * wrong role = the "no access" screen. Everything else is allowed through.
 */
export function gateDecision(
  pathname: string,
  role: string | null | undefined,
  search = "",
): GateDecision {
  const segment = protectedSegment(pathname);
  if (segment === null) return { action: "allow" };
  const locale = localeFromPath(pathname);

  if (!role) {
    return {
      action: "redirect",
      locale,
      reason: "signIn",
      callbackUrl: callbackPath(pathname, search),
    };
  }
  if (segment === "signedIn") return { action: "allow" };
  const needed = segment === "admin" ? "ADMIN" : "AGENCY";
  if (role === needed) return { action: "allow" };
  return { action: "redirect", locale, reason: "noAccess" };
}

/**
 * Is this one of the "my listing" edit pages — /account/listings/<id> (a
 * private owner's) or /agency/listings/<id> (an agency's)? Returns which kind
 * and the id, or null. "new" and "verify-phone" are pages of their own, not
 * listing ids. Used by src/proxy.ts to answer a real 404 (not a "Page not
 * found" text sent with an OK status) for a listing the caller doesn't own:
 * those pages stream behind a loading skeleton, and once streaming starts
 * the status can no longer change. `missing` = the id is longer than any
 * real listing id, so the answer is "not found" without a lookup.
 */
export function ownListingPage(
  pathname: string,
): { kind: "owner" | "agency"; id: string; locale: string; missing: boolean } | null {
  const parts = pathname.split("/").filter(Boolean);
  const locale = localeFromPath(pathname);
  const rest = isLocale(parts[0]) ? parts.slice(1) : parts;
  if (rest.length !== 3 || rest[1] !== "listings") return null;
  const id = rest[2];
  if (id === "new" || id === "verify-phone") return null;
  // No listing id is ever longer than this (the listing actions refuse one
  // too), so an over-long id is simply "not found" — no lookup needed.
  const missing = id.length > MAX_LISTING_ID;
  if (rest[0] === "account") return { kind: "owner", id, locale, missing };
  if (rest[0] === "agency") return { kind: "agency", id, locale, missing };
  return null;
}

/** Longest listing id the listing pages and actions accept. */
export const MAX_LISTING_ID = 64;
