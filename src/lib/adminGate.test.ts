// Route-group access-gate tests. Run with: npm test
//
// These prove the pentest fix: an UNAUTHENTICATED request (role = null) and a
// NON-ADMIN request (e.g. an AGENCY user) to every admin page are turned into
// a redirect BEFORE the page renders — so the middleware never lets the admin
// page's Server Component run its DB query and stream another tenant's buyer
// PII into the response body. A redirect response has an EMPTY body, so there
// is nothing left to leak. Imported directly (no next/* deps) so it runs under
// `tsx` like the other unit tests.
import {
  callbackPath,
  gateDecision,
  localeFromPath,
  ownListingPage,
  protectedSegment,
  signInReturnPath,
} from "./adminGate";

let failures = 0;

function expectEqual<T>(label: string, actual: T, expected: T) {
  if (actual !== expected) {
    console.error(`FAIL ${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
    failures++;
  } else {
    console.log(`ok   ${label}`);
  }
}

// Every admin page in the (admin) route group, in the locale-prefixed form the
// browser (and curl) requests. If any of these ever streams to a non-admin,
// buyer PII leaks — so each must redirect for anyone who isn't ADMIN.
const ADMIN_PAGES = [
  "/en/admin",
  "/en/admin/agencies",
  "/en/admin/inquiries",
  "/en/admin/inquiries?status=NEW",
  "/en/admin/listings",
  "/en/admin/listings/new",
  "/en/admin/listings/abc123",
  "/en/admin/market-stats",
  "/en/admin/market-stats/new",
  "/en/admin/properties",
  "/en/admin/properties/new",
  "/en/admin/properties/abc123",
  "/en/admin/review",
  // Arabic locale + the bare (pre-locale-prefix) form the middleware may see.
  "/ar/admin/inquiries",
  "/admin/inquiries",
];

for (const page of ADMIN_PAGES) {
  const path = page.split("?")[0];
  // Unauthenticated (no session token → role null): must redirect.
  expectEqual(
    `unauth blocked: ${page}`,
    gateDecision(path, null).action,
    "redirect",
  );
  // Signed in as a non-admin AGENCY user: must still redirect (no cross-tenant
  // admin inbox for an agency account).
  expectEqual(
    `agency blocked from admin: ${page}`,
    gateDecision(path, "AGENCY").action,
    "redirect",
  );
  // A real ADMIN is allowed through.
  expectEqual(
    `admin allowed: ${page}`,
    gateDecision(path, "ADMIN").action,
    "allow",
  );
}

// The redirect keeps the caller's locale so an Arabic visitor lands on the
// Arabic login page.
expectEqual("locale preserved (ar)", localeFromPath("/ar/admin/inquiries"), "ar");
expectEqual("locale default (bare)", localeFromPath("/admin/inquiries"), "en");

// Agency group: needs the AGENCY role; ADMIN and unauthenticated are bounced
// (agency pages are scoped to the session's own agencyId).
expectEqual("agency page: unauth blocked", gateDecision("/en/agency/enquiries", null).action, "redirect");
expectEqual("agency page: admin blocked", gateDecision("/en/agency/enquiries", "ADMIN").action, "redirect");
expectEqual("agency page: agency allowed", gateDecision("/en/agency/enquiries", "AGENCY").action, "allow");

// Public pages are never gated.
for (const publicPath of ["/en", "/ar", "/en/market", "/en/properties", "/en/login", "/en/list-with-us", "/en/no-access"]) {
  expectEqual(`public allowed: ${publicPath}`, gateDecision(publicPath, null).action, "allow");
  expectEqual(`public segment null: ${publicPath}`, protectedSegment(publicPath), null);
}

// Signed out → sign in, then straight back to the page asked for (locale
// taken off; the sign-in page puts the current one back).
{
  const d = gateDecision("/en/favorites", null);
  expectEqual("favorites signed out: redirect", d.action, "redirect");
  expectEqual("favorites signed out: to sign-in", d.action === "redirect" && d.reason, "signIn");
  expectEqual("favorites signed out: comes back", d.action === "redirect" && d.callbackUrl, "/favorites");
  const q = gateDecision("/ar/account/listings", null, "?submitted=1");
  expectEqual("query kept + Arabic locale", q.action === "redirect" && `${q.locale} ${q.callbackUrl}`, "ar /account/listings?submitted=1");
  const admin = gateDecision("/en/admin/review", null);
  expectEqual("admin signed out: comes back", admin.action === "redirect" && admin.callbackUrl, "/admin/review");
}
// Signed in with the wrong role → the "no access" page, never sign-in again.
expectEqual("user on admin: noAccess", (() => { const d = gateDecision("/en/admin", "USER"); return d.action === "redirect" && d.reason; })(), "noAccess");
expectEqual("user on agency: noAccess", (() => { const d = gateDecision("/ar/agency", "USER"); return d.action === "redirect" && d.reason; })(), "noAccess");
// Any signed-in account may open its own account pages.
for (const role of ["USER", "AGENCY", "ADMIN"]) {
  expectEqual(`favorites allowed for ${role}`, gateDecision("/en/favorites", role).action, "allow");
}
expectEqual("account segment", protectedSegment("/en/account/listings/abc"), "signedIn");
expectEqual("callbackPath bare", callbackPath("/favorites"), "/favorites");
expectEqual("callbackPath locale root", callbackPath("/en"), "/");

// After sign-in: same-site paths only, never the sign-in page, locale removed.
expectEqual("return: plain path", signInReturnPath("/favorites"), "/favorites");
expectEqual("return: strips locale", signInReturnPath("/ar/favorites?x=1"), "/favorites?x=1");
expectEqual("return: other host refused", signInReturnPath("https://evil.example/x"), null);
expectEqual("return: protocol-relative refused", signInReturnPath("//evil.example"), null);
expectEqual("return: backslash trick refused", signInReturnPath("/\\evil.example"), null);
expectEqual("return: login loop refused", signInReturnPath("/en/login"), null);
expectEqual("return: empty", signInReturnPath(""), null);

// "My listing" pages the proxy checks ownership for (a real 404 otherwise).
expectEqual("ownListing: owner", JSON.stringify(ownListingPage("/en/account/listings/abc123")), JSON.stringify({ kind: "owner", id: "abc123", locale: "en", missing: false }));
expectEqual("ownListing: agency ar", JSON.stringify(ownListingPage("/ar/agency/listings/xyz")), JSON.stringify({ kind: "agency", id: "xyz", locale: "ar", missing: false }));
expectEqual("ownListing: over-long id is missing", ownListingPage("/en/agency/listings/" + "a".repeat(65))?.missing, true);
expectEqual("ownListing: 64-char id is looked up", ownListingPage("/en/account/listings/" + "a".repeat(64))?.missing, false);
expectEqual("ownListing: new is a page", ownListingPage("/en/account/listings/new"), null);
expectEqual("ownListing: verify-phone is a page", ownListingPage("/en/account/listings/verify-phone"), null);
expectEqual("ownListing: list page", ownListingPage("/en/agency/listings"), null);
expectEqual("ownListing: public property", ownListingPage("/en/properties/abc"), null);

for (const bad of ["/..//evil.example", "/.//evil.example", "/x/..//evil.example", "/%2e%2e//evil.example", "/en/..//evil.example"]) {
  expectEqual(`return: dot-segment trick refused ${bad}`, signInReturnPath(bad), null);
}

if (failures > 0) {
  console.error(`\n${failures} test(s) failed`);
  process.exit(1);
}
console.log("\nAll admin-gate tests passed.");
