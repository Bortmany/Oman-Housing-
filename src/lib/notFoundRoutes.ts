// Which addresses are "Page not found" — decided in the request guard
// (src/proxy.ts) BEFORE anything renders.
//
// Why this exists: in this Next.js version, a page that calls the built-in
// notFound() while the first screen is being drawn gets a bare emergency page
// instead of the normal layout — no language or text direction, no
// before-paint theme script (so a dark-mode visitor sees a white flash) and no
// text at all with JavaScript off. So the guard answers these addresses
// itself: it sends them to the catch-all page (src/app/[locale]/[...rest]),
// which draws the "Page not found" screen inside the normal layout, with a
// real 404 status.
//
// Pure and free of app/next imports on purpose, so it unit-tests directly
// under `tsx` (notFoundRoutes.test.ts also checks KNOWN_PAGES against the real
// page files, so a new page can never be mistaken for a missing one).

import { localeFromPath } from "./adminGate";

const LOCALES: readonly string[] = ["en", "ar"];

/**
 * Every page under src/app/[locale], without the locale and with route groups
 * like "(public)" left out. `[x]` stands for one segment of any value. Keep in
 * step with the page files — the test fails if they drift apart.
 */
export const KNOWN_PAGES: readonly string[] = [
  "/",
  "/account",
  "/account/listings",
  "/account/listings/[id]",
  "/account/listings/new",
  "/account/listings/verify-phone",
  "/admin",
  "/admin/ads",
  "/admin/ads/[id]",
  "/admin/ads/new",
  "/admin/agencies",
  "/admin/inquiries",
  "/admin/listings",
  "/admin/listings/[id]",
  "/admin/listings/new",
  "/admin/market-stats",
  "/admin/market-stats/import",
  "/admin/market-stats/new",
  "/admin/payments",
  "/admin/properties",
  "/admin/properties/[id]",
  "/admin/properties/new",
  "/admin/review",
  "/admin/settings",
  "/admin/settings/prices",
  "/agency",
  "/agency/data",
  "/agency/enquiries",
  "/agency/listings",
  "/agency/listings/[id]",
  "/agency/listings/new",
  "/agency/profile",
  "/calculators",
  "/calculators/affordability",
  "/calculators/mortgage",
  "/calculators/rental-yield",
  "/calculators/roi",
  "/favorites",
  "/feature/[listingId]",
  "/feature/result",
  "/list-with-us",
  "/login",
  "/market",
  "/market/[neighborhood]",
  "/market/compare",
  "/no-access",
  "/privacy",
  "/properties",
  "/properties/[id]",
  "/properties/compare",
  "/register",
  "/terms",
];

/**
 * The address the guard shows the "Page not found" screen at when the
 * visitor's own address is a real page whose record is missing (the address
 * bar still shows what they typed). Deliberately not a real page, so it lands
 * on the catch-all — and visiting it directly is a 404 too.
 */
export const NOT_FOUND_SEGMENT = "page-not-found";

/**
 * Request header the guard sets when it has decided an address is not found.
 * The catch-all page draws the full screen only when it is present (the guard
 * set the 404 status); without it (in-app navigation, which the guard leaves
 * alone) the page falls back to the built-in not-found.
 */
export const NOT_FOUND_HEADER = "x-opip-not-found";

function decodeSegment(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

type Match = { pattern: string; params: string[] };

/** The page an address after the locale opens, fixed segments before `[x]`. */
function matchPage(rest: string[]): Match | null {
  let best: Match | null = null;
  let bestDynamic = Infinity;
  for (const pattern of KNOWN_PAGES) {
    const parts = pattern.split("/").filter(Boolean);
    if (parts.length !== rest.length) continue;
    const params: string[] = [];
    let dynamic = 0;
    let ok = true;
    for (let i = 0; i < parts.length; i++) {
      if (parts[i].startsWith("[")) {
        dynamic++;
        params.push(decodeSegment(rest[i]));
      } else if (parts[i] !== rest[i]) {
        ok = false;
        break;
      }
    }
    if (ok && dynamic < bestDynamic) {
      best = { pattern, params };
      bestDynamic = dynamic;
    }
  }
  return best;
}

/**
 * What the guard should do about an address, before any record is looked up:
 * - `skip`: not a locale page at all (the language redirect handles it first);
 * - `unknown`: no page answers this address — Page not found;
 * - `page`: a real page; `record` is set when the page shows one record by id
 *   (a home, an area, ...), which the guard then looks up.
 */
export type RouteCheck =
  | { kind: "skip" }
  | { kind: "unknown"; locale: string }
  | { kind: "page"; locale: string; pattern: string; record: RecordRef | null };

export type RecordRef =
  | { type: "property"; id: string }
  | { type: "area"; slug: string }
  | { type: "adminAd"; id: string }
  | { type: "adminListing"; id: string }
  | { type: "adminProperty"; id: string }
  | { type: "featureListing"; id: string }
  // The owner's / agency's own listing pages. The guard looks these up
  // through ownListingPage (src/lib/adminGate.ts), with the caller's session.
  | { type: "ownerListing"; id: string }
  | { type: "agencyListing"; id: string };

const RECORD_PAGES: Record<string, (param: string) => RecordRef> = {
  "/properties/[id]": (id) => ({ type: "property", id }),
  "/market/[neighborhood]": (slug) => ({ type: "area", slug }),
  "/admin/ads/[id]": (id) => ({ type: "adminAd", id }),
  "/admin/listings/[id]": (id) => ({ type: "adminListing", id }),
  "/admin/properties/[id]": (id) => ({ type: "adminProperty", id }),
  "/feature/[listingId]": (id) => ({ type: "featureListing", id }),
  "/account/listings/[id]": (id) => ({ type: "ownerListing", id }),
  "/agency/listings/[id]": (id) => ({ type: "agencyListing", id }),
};

/** Longest id or slug any real record has; anything longer is simply missing. */
export const MAX_RECORD_KEY = 200;

export function checkRoute(pathname: string): RouteCheck {
  const parts = pathname.split("/").filter(Boolean);
  if (!LOCALES.includes(parts[0] ?? "")) return { kind: "skip" };
  const locale = localeFromPath(pathname);
  const match = matchPage(parts.slice(1));
  if (!match) return { kind: "unknown", locale };
  const toRecord = RECORD_PAGES[match.pattern];
  return {
    kind: "page",
    locale,
    pattern: match.pattern,
    record: toRecord ? toRecord(match.params[0]) : null,
  };
}

// --- Addresses with a dot and no language prefix -----------------------------
//
// Scanners try addresses like /wp-login.php, /.env or /xmlrpc.php. Without a
// language prefix these used to reach Next.js's own bare 404 (English only, no
// layout, blank without JavaScript). The guard now answers them with the full
// "Page not found" screen in the visitor's language — but every REAL file
// must pass straight through untouched.

/**
 * Every real file or folder at the top of the site that has a dot in its
 * address or holds files that do: the contents of public/ plus the files the
 * app itself serves at the top (src/app/favicon.ico, robots.ts → robots.txt,
 * sitemap.ts → sitemap.xml). Keep in step with those — the test fails if
 * they drift apart. `_next` (scripts, styles, fonts, images) never reaches
 * this check (the guard's matcher leaves it out), nor does /api.
 */
export const STATIC_ROOT_ENTRIES: readonly string[] = [
  "favicon.ico",
  "file.svg",
  "globe.svg",
  "map",
  "next.svg",
  "og-default.jpg",
  "robots.txt",
  "sitemap.xml",
  "templates",
  "vercel.svg",
  "window.svg",
];

/**
 * The entries in STATIC_ROOT_ENTRIES that are folders in public/ (the test
 * checks this against the disk). An address inside one is a real file only
 * if that file is really there — `/templates/nope.csv` is "Page not found".
 */
export const STATIC_ROOT_FOLDERS: readonly string[] = ["map", "templates"];

/**
 * An address with no /en or /ar prefix whose last part has a dot, and that is
 * not a real file — so "Page not found". False for real files, for language
 * addresses (checkRoute handles those) and for dot-free addresses (the
 * language redirect handles those).
 *
 * `isPublicFile` answers "is this path (inside public/, segments already
 * decoded and joined with /) a real file?" — the guard passes the disk check
 * from src/lib/publicFiles.ts. Without it, anything inside a static folder
 * counts as real (the safe side: a real file is never blocked).
 * Below a real top-level FILE (`/robots.txt/x`, `/og-default.jpg/x`) there is
 * never anything, so that is always "Page not found".
 */
export function isMissingFileAddress(
  pathname: string,
  isPublicFile?: (relativePath: string) => boolean,
): boolean {
  const parts = pathname.split("/").filter(Boolean);
  if (parts.length === 0) return false;
  if (LOCALES.includes(parts[0])) return false;
  if (["_next", "_vercel", "api"].includes(parts[0])) return false;
  const hasDot = parts.some((p) => p.includes("."));
  const top = decodeSegment(parts[0]);
  if (STATIC_ROOT_ENTRIES.includes(top)) {
    if (parts.length === 1) return false;
    if (!STATIC_ROOT_FOLDERS.includes(top)) return true;
    if (!hasDot || !isPublicFile) return false;
    return !isPublicFile(parts.map(decodeSegment).join("/"));
  }
  return hasDot;
}

/**
 * The visitor's language when the address doesn't name one: the language
 * they last chose (next-intl's NEXT_LOCALE cookie), else their browser's
 * first preference between English and Arabic, else English — the same order
 * the language redirect uses.
 */
export function preferredLocale(cookieLocale: string | undefined, acceptLanguage: string | null): string {
  if (cookieLocale && LOCALES.includes(cookieLocale)) return cookieLocale;
  const prefs = (acceptLanguage ?? "")
    .split(",")
    .map((part, index) => {
      const [tag, ...params] = part.trim().split(";");
      const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
      const weight = q ? Number(q.slice(2)) : 1;
      return { lang: tag.trim().toLowerCase().split("-")[0], weight: Number.isFinite(weight) ? weight : 0, index };
    })
    .filter((p) => p.weight > 0 && LOCALES.includes(p.lang))
    .sort((a, b) => b.weight - a.weight || a.index - b.index);
  return prefs[0]?.lang ?? "en";
}
