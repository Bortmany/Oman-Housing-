import createMiddleware from "next-intl/middleware";
import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { routing } from "./i18n/routing";
import { isValidCallbackCookie } from "./lib/safePath";
import { gateDecision, ownListingPage } from "./lib/adminGate";
import { ownershipWhere, publicPropertyWhere } from "./lib/listings/rules";
import {
  checkRoute,
  isMissingFileAddress,
  MAX_RECORD_KEY,
  preferredLocale,
  NOT_FOUND_HEADER,
  NOT_FOUND_SEGMENT,
} from "./lib/notFoundRoutes";
import { publicFileExists } from "./lib/publicFiles";

// Locale detection + /en//ar prefixing.
const intlMiddleware = createMiddleware(routing);

// ---------------------------------------------------------------------------
// Route-group access gate (the pentest fix). The (admin) route-group LAYOUT
// calling redirect() does NOT protect data: in the App Router a layout and its
// page render in parallel, so an admin page's Server Component still runs its
// DB query and streams the result into the layout's 307 body — i.e. a
// cookie-less `curl /en/admin/inquiries` got a 307→/login whose body still
// contained every agency's buyer PII. So we STOP the request here, before any
// Server Component can render/stream, and return an empty-bodied redirect.
// (Per-page enforceAdminPage() in src/lib/require-admin.ts is the belt-and-
// braces second layer.) Session strategy is JWT, so we read the role straight
// off the signed session-token cookie.
// ---------------------------------------------------------------------------
type SessionClaims = { role: string | null; id: string | null; agencyId: string | null };

async function sessionRole(request: NextRequest): Promise<string | null> {
  return (await sessionClaims(request)).role;
}

async function sessionClaims(request: NextRequest): Promise<SessionClaims> {
  try {
    // The auth cookie is `__Secure-`prefixed only when it was set on HTTPS;
    // detect that from the cookie actually present so this works in dev (http)
    // and prod (https) without guessing.
    const secureCookie = request.cookies.has(
      "__Secure-authjs.session-token",
    );
    const token = await getToken({
      req: request,
      secret: process.env.AUTH_SECRET,
      secureCookie,
    });
    return {
      role: (token?.role as string | undefined) ?? null,
      id: (token?.id as string | undefined) ?? null,
      agencyId: (token?.agencyId as string | undefined) ?? null,
    };
  } catch {
    // If the token can't be read (misconfig, tampered cookie), treat the caller
    // as unauthenticated — the gate then bounces them, which fails safe.
    return { role: null, id: null, agencyId: null };
  }
}

type Actor = { userId: string; agencyId: string | null };

/** The owner / agency a signed-in caller acts as on "my listing" pages. */
function listingActor(kind: "owner" | "agency" | "either", claims: SessionClaims): Actor | null {
  if (!claims.id) return null;
  if ((kind === "owner" || kind === "either") && claims.role === "USER" && !claims.agencyId) {
    return { userId: claims.id, agencyId: null };
  }
  if ((kind === "agency" || kind === "either") && claims.role === "AGENCY" && claims.agencyId) {
    return { userId: claims.id, agencyId: claims.agencyId };
  }
  return null;
}

/**
 * Is this a "Page not found" address? Returns the locale to answer in, or
 * null to carry on to the page. Decided here, BEFORE anything renders,
 * because a page calling notFound() while the first screen is drawn gets a
 * bare emergency page in this Next.js version (no language, no theme script,
 * nothing readable without JavaScript) — and a page with a loading skeleton
 * could only ever answer 200. Covers addresses no page answers, and real
 * pages whose record is missing or not the caller's — each with the same
 * rule the page itself uses (ownershipWhere: a missing listing and someone
 * else's look the same; publicPropertyWhere: a home that isn't public looks
 * missing). Only full page loads (GET/HEAD, not the in-app navigation
 * requests, which keep the page's own not-found). Anything unexpected (a
 * database hiccup) just carries on to the page, which still checks for itself.
 */
async function notFoundLocale(request: NextRequest): Promise<string | null> {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  if (request.headers.get("rsc") === "1") return null;
  const pathname = request.nextUrl.pathname;
  // /wp-login.php, /.env ... — no language in the address, so answer in the
  // visitor's own (the same choice the language redirect would make).
  if (isMissingFileAddress(pathname, publicFileExists)) {
    return preferredLocale(request.cookies.get("NEXT_LOCALE")?.value, request.headers.get("accept-language"));
  }
  const route = checkRoute(pathname);
  if (route.kind === "skip") return null;
  if (route.kind === "unknown") return route.locale;

  try {
    const own = ownListingPage(pathname);
    if (own) {
      if (own.missing) return route.locale;
      const actor = listingActor(own.kind, await sessionClaims(request));
      if (!actor) return null;
      const { prisma } = await import("./lib/prisma");
      const owned = await prisma.listing.findFirst({
        where: { id: own.id, ...ownershipWhere(actor) },
        select: { id: true },
      });
      return owned ? null : route.locale;
    }

    if (route.pattern === "/feature/result") {
      const claims = await sessionClaims(request);
      if (!claims.id) return null;
      const p = request.nextUrl.searchParams.get("p");
      const id = p ? p.slice(0, 64) : "";
      if (!id) return route.locale;
      const { prisma } = await import("./lib/prisma");
      const payment = await prisma.payment.findFirst({
        where: { id, userId: claims.id },
        select: { id: true },
      });
      return payment ? null : route.locale;
    }

    const record = route.record;
    if (!record) return null;
    const key = record.type === "area" ? record.slug : record.id;
    if (!key || key.length > MAX_RECORD_KEY) return route.locale;
    const { prisma } = await import("./lib/prisma");
    let found: { id: string } | null;
    switch (record.type) {
      case "property":
        found = await prisma.property.findFirst({
          where: { id: record.id, ...publicPropertyWhere },
          select: { id: true },
        });
        break;
      case "area":
        found = await prisma.neighborhood.findUnique({ where: { slug: record.slug }, select: { id: true } });
        break;
      // Admin pages: the gate above has already confirmed an admin.
      case "adminAd":
        found = await prisma.adCampaign.findUnique({ where: { id: record.id }, select: { id: true } });
        break;
      case "adminListing":
        found = await prisma.listing.findUnique({ where: { id: record.id }, select: { id: true } });
        break;
      case "adminProperty":
        found = await prisma.property.findUnique({ where: { id: record.id }, select: { id: true } });
        break;
      case "featureListing": {
        // Only the listing's own owner / agency; anyone else (an admin too)
        // gets the same not-found as a missing listing, like the page.
        const claims = await sessionClaims(request);
        if (!claims.id) return null;
        const actor = listingActor("either", claims);
        if (!actor) return route.locale;
        found = await prisma.listing.findFirst({
          where: { id: record.id, ...ownershipWhere(actor) },
          select: { id: true },
        });
        break;
      }
      // Own listing pages are answered by the ownListingPage step above.
      case "ownerListing":
      case "agencyListing":
        return null;
    }
    return found ? null : route.locale;
  } catch {
    return null;
  }
}

/**
 * Draw the "Page not found" screen (the catch-all page, inside the normal
 * layout) with a real 404 status; the address bar keeps what was typed.
 * `headers` are the request headers to pass on (already cleaned of a
 * poisoned cookie when there was one).
 */
function notFoundResponse(origin: string, locale: string, headers: Headers): NextResponse {
  headers.set(NOT_FOUND_HEADER, "1");
  // The language the page is drawn in. next-intl's own step is skipped on
  // this path, so pass the locale the way it would (its request header).
  headers.set("X-NEXT-INTL-LOCALE", locale);
  return NextResponse.rewrite(new URL(`/${locale}/${NOT_FOUND_SEGMENT}`, origin), {
    status: 404,
    request: { headers },
  });
}

/**
 * If the request targets a protected route group and the caller lacks the
 * required role, return an empty redirect: signed out → that locale's /login
 * with `callbackUrl` (the page they asked for, so they come straight back);
 * signed in with the wrong role → the "no access" page. Otherwise return null
 * and let the request continue.
 */
async function gate(
  request: NextRequest,
  origin: string,
): Promise<NextResponse | null> {
  const pathname = request.nextUrl.pathname;
  // Cheap pre-check so we only decode the JWT for protected paths.
  if (!/(^|\/)(admin|agency|account|favorites|feature)(\/|$)/.test(pathname)) return null;
  // A missing file (/admin/x.php) is just "Page not found", never a sign-in.
  if (isMissingFileAddress(pathname, publicFileExists)) return null;

  const role = await sessionRole(request);
  const decision = gateDecision(pathname, role, request.nextUrl.search);
  if (decision.action === "allow") return null;
  if (decision.reason === "noAccess") {
    return NextResponse.redirect(new URL(`/${decision.locale}/no-access`, origin));
  }
  const login = new URL(`/${decision.locale}/login`, origin);
  if (decision.callbackUrl) login.searchParams.set("callbackUrl", decision.callbackUrl);
  return NextResponse.redirect(login);
}

// Auth.js re-validates the `authjs.callback-url` COOKIE on every request
// (its internal `isValidHttpUrl` in @auth/core/lib/utils/assert.js). A
// malformed value there — e.g. from a crafted `/login?callbackUrl=<junk>`
// link that poisons a victim's cookie — makes it throw `InvalidCallbackUrl`,
// which 500s EVERY page render until the cookie is manually deleted. We can't
// stop Auth.js from checking, so we sanitise the cookie BEFORE it reaches the
// app: rebuild the request with the bad cookie removed from the `Cookie`
// header (so Auth.js sees it as absent), then clear it in the browser too so
// it self-heals. (The secure-prefix variant is handled for HTTPS.)
const CALLBACK_COOKIE_NAMES = [
  "authjs.callback-url",
  "__Secure-authjs.callback-url",
];

/** decodeURIComponent that never throws — a value like "%%%" falls back raw. */
function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export default async function proxy(request: NextRequest) {
  const origin = request.nextUrl.origin;
  const cookieHeader = request.headers.get("cookie") ?? "";

  // Role gate FIRST: refuse admin/agency requests from the wrong role before
  // any Server Component can render/stream (see block comment above).
  const blocked = await gate(request, origin);
  if (blocked) return blocked;

  // Addresses with a dot and no language prefix (see the matcher below):
  // a real file (favicon, robots.txt, sitemap.xml, the files in public/ —
  // inside /map and /templates checked on disk) passes straight through,
  // untouched; anything else is "Page not found" —
  // the full screen for a page load (decided in notFoundLocale), a bare 404
  // for anything else (a scanner's POST /xmlrpc.php).
  const path = request.nextUrl.pathname;
  if (path.includes(".") && !/^\/(en|ar)(\/|$)/.test(path) && !path.startsWith("/api/")) {
    if (!isMissingFileAddress(path, publicFileExists)) return NextResponse.next();
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new NextResponse(null, { status: 404 });
    }
  }
  const missingLocale = await notFoundLocale(request);

  // Work off the RAW Cookie header, not request.cookies.get(): the latter
  // silently mishandles a badly percent-encoded value (e.g. "%%%") so a
  // poisoned cookie could slip through, while Auth.js still chokes on it.
  const cleared: string[] = [];
  const kept = cookieHeader
    .split(";")
    .map((p) => p.trim())
    .filter(Boolean)
    .filter((part) => {
      const eq = part.indexOf("=");
      const name = (eq === -1 ? part : part.slice(0, eq)).trim();
      if (!CALLBACK_COOKIE_NAMES.includes(name)) return true;
      const value = eq === -1 ? "" : safeDecode(part.slice(eq + 1));
      if (isValidCallbackCookie(value, origin)) return true;
      cleared.push(name);
      return false; // drop the poisoned callback cookie
    });

  // API routes (Auth.js's own `/api/auth/*`, `/api/health`) are NOT locale-
  // routed, so next-intl must never touch them — they just pass through.
  // Everything else goes through next-intl for locale detection/prefixing.
  const isApi = request.nextUrl.pathname.startsWith("/api");

  // No poisoned callback cookie — normal path, untouched.
  if (cleared.length === 0) {
    if (missingLocale) return notFoundResponse(origin, missingLocale, new Headers(request.headers));
    return isApi ? NextResponse.next() : intlMiddleware(request);
  }

  // Rebuild the request with the bad cookie(s) removed so everything
  // downstream (Auth.js's assert on both page renders AND `/api/auth/*`, plus
  // RSC `auth()`) sees them as absent. Reconstructing/forwarding the headers
  // is what actually carries the change — mutating `request.cookies` alone
  // does not survive next-intl's response.
  const headers = new Headers(request.headers);
  if (kept.length) headers.set("cookie", kept.join("; "));
  else headers.delete("cookie");

  const response = missingLocale
    ? notFoundResponse(origin, missingLocale, headers)
    : isApi
    ? NextResponse.next({ request: { headers } })
    : intlMiddleware(new NextRequest(request.url, { headers, method: request.method }));

  // Tell the browser to forget the poisoned cookie so it doesn't keep sending
  // it (a well-formed one from a later login is left untouched).
  for (const name of cleared) {
    response.cookies.set(name, "", { maxAge: 0, path: "/" });
  }
  return response;
}

// Run on everything except Next internals and static files — INCLUDING /api,
// so a poisoned callback-url cookie is stripped before Auth.js's endpoints
// (and any route that calls `auth()`) can choke on it. next-intl is still only
// invoked for non-/api paths (see `isApi` above).
// The second pattern also brings language-prefixed addresses WITH a dot
// (`/en/wp-login.php`) to the guard, so they get the full "Page not found"
// screen too; static files never live under /en or /ar.
// The third brings the other addresses with a dot (`/wp-login.php`, `/.env`,
// `/templates/nope.csv`) so they get it too, in the visitor's language. It
// leaves out only Next's own `_next` and /api. Real files are let straight
// through above: the few at the top (favicon, robots.txt, sitemap.xml,
// public/*.svg ... — STATIC_ROOT_ENTRIES in src/lib/notFoundRoutes.ts) by
// name, and those inside public/map and public/templates after a quick look
// on disk (src/lib/publicFiles.ts).
export const config = {
  matcher: [
    "/((?!_next|_vercel|.*\\..*).*)",
    "/(en|ar)/:path*",
    "/((?!_next/|_vercel/|api/).*\\..*)",
  ],
};
