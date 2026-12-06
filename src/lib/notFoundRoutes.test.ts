// "Page not found" routing tests. Run with: npm test
//
// The request guard decides which addresses are not found before anything
// renders (see notFoundRoutes.ts). These prove (1) the list of known pages is
// exactly the real page files — so a new page is never answered "not found"
// and a removed one never slips through — and (2) addresses are sorted the
// way the guard needs.
import { readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import {
  checkRoute,
  isMissingFileAddress,
  KNOWN_PAGES,
  NOT_FOUND_SEGMENT,
  preferredLocale,
  STATIC_ROOT_ENTRIES,
  STATIC_ROOT_FOLDERS,
} from "./notFoundRoutes";
import { publicFileExists } from "./publicFiles";

let failures = 0;

function expectEqual<T>(label: string, actual: T, expected: T) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) {
    console.error(`FAIL ${label}: expected ${e}, got ${a}`);
    failures++;
  } else {
    console.log(`ok   ${label}`);
  }
}

// --- 1. The list matches the page files ------------------------------------
const localeDir = join(process.cwd(), "src", "app", "[locale]");

function pageFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...pageFiles(full));
    else if (name === "page.tsx" || name === "page.ts") out.push(full);
  }
  return out;
}

const fromFiles = pageFiles(localeDir)
  .map((file) =>
    relative(localeDir, file)
      .split(sep)
      .slice(0, -1)
      // Route groups like "(public)" don't appear in the address.
      .filter((seg) => !(seg.startsWith("(") && seg.endsWith(")"))),
  )
  // The catch-all is the not-found page itself, not a known page.
  .filter((segs) => !segs.some((s) => s.startsWith("[...")))
  .map((segs) => "/" + segs.join("/"))
  .sort();

expectEqual("KNOWN_PAGES lists exactly the page files", [...KNOWN_PAGES].sort(), fromFiles);
expectEqual(
  "the not-found address is not a real page",
  KNOWN_PAGES.includes(`/${NOT_FOUND_SEGMENT}`),
  false,
);
expectEqual(
  "the catch-all page file exists",
  pageFiles(localeDir).some((f) => f.includes(`${sep}[...rest]${sep}`)),
  true,
);

// --- 2. Sorting addresses ---------------------------------------------------
expectEqual("no locale → skip (language redirect first)", checkRoute("/nowhere"), { kind: "skip" });
expectEqual("API → skip", checkRoute("/api/health"), { kind: "skip" });
expectEqual("unknown English address", checkRoute("/en/nowhere-404"), { kind: "unknown", locale: "en" });
expectEqual("unknown Arabic address", checkRoute("/ar/nowhere/deeper"), { kind: "unknown", locale: "ar" });
expectEqual("the not-found address itself is unknown", checkRoute(`/ar/${NOT_FOUND_SEGMENT}`), {
  kind: "unknown",
  locale: "ar",
});
expectEqual("home page", checkRoute("/en"), { kind: "page", locale: "en", pattern: "/", record: null });
expectEqual("plain page", checkRoute("/ar/calculators/roi"), {
  kind: "page",
  locale: "ar",
  pattern: "/calculators/roi",
  record: null,
});
expectEqual("fixed segment wins over [id]", checkRoute("/en/properties/compare"), {
  kind: "page",
  locale: "en",
  pattern: "/properties/compare",
  record: null,
});
expectEqual("admin 'new' is not a record", checkRoute("/en/admin/ads/new"), {
  kind: "page",
  locale: "en",
  pattern: "/admin/ads/new",
  record: null,
});
expectEqual("home by id", checkRoute("/en/properties/abc123"), {
  kind: "page",
  locale: "en",
  pattern: "/properties/[id]",
  record: { type: "property", id: "abc123" },
});
expectEqual("area by slug (decoded)", checkRoute("/ar/market/al%20khuwair"), {
  kind: "page",
  locale: "ar",
  pattern: "/market/[neighborhood]",
  record: { type: "area", slug: "al khuwair" },
});
expectEqual("badly encoded slug kept as typed", checkRoute("/en/market/%%%").kind, "page");
expectEqual("admin listing", checkRoute("/en/admin/listings/x1"), {
  kind: "page",
  locale: "en",
  pattern: "/admin/listings/[id]",
  record: { type: "adminListing", id: "x1" },
});
expectEqual("feature page", checkRoute("/en/feature/l9"), {
  kind: "page",
  locale: "en",
  pattern: "/feature/[listingId]",
  record: { type: "featureListing", id: "l9" },
});
expectEqual("feature result is not a record page", checkRoute("/en/feature/result"), {
  kind: "page",
  locale: "en",
  pattern: "/feature/result",
  record: null,
});
expectEqual("owner listing page is a record page", checkRoute("/en/account/listings/x"), {
  kind: "page",
  locale: "en",
  pattern: "/account/listings/[id]",
  record: { type: "ownerListing", id: "x" },
});
expectEqual("agency listing page is a record page", checkRoute("/ar/agency/listings/y").kind === "page" && (checkRoute("/ar/agency/listings/y") as { record: unknown }).record, { type: "agencyListing", id: "y" });
expectEqual("too many segments under a record page", checkRoute("/en/properties/a/b"), {
  kind: "unknown",
  locale: "en",
});

// --- 3. Addresses with a dot and no language --------------------------------
// The real files at the top of the site: public/ plus the app's own
// favicon.ico, robots.ts (robots.txt) and sitemap.ts (sitemap.xml).
const appDir = join(process.cwd(), "src", "app");
const metadataFiles: Record<string, string> = {
  "favicon.ico": "favicon.ico",
  "robots.ts": "robots.txt",
  "sitemap.ts": "sitemap.xml",
  "manifest.ts": "manifest.webmanifest",
  "icon.png": "icon.png",
  "apple-icon.png": "apple-icon.png",
};
const realRoot = [
  ...readdirSync(join(process.cwd(), "public")),
  ...readdirSync(appDir).filter((f) => f in metadataFiles).map((f) => metadataFiles[f]),
].sort();
expectEqual("STATIC_ROOT_ENTRIES lists exactly the real top-level files", [...STATIC_ROOT_ENTRIES].sort(), realRoot);
for (const real of [
  "/favicon.ico",
  "/robots.txt",
  "/sitemap.xml",
  "/og-default.jpg",
  "/next.svg",
  "/map/fonts/Noto%20Sans%20Regular/0-255.pbf",
  "/map/mapbox-gl-rtl-text.js",
  "/templates/market-stats-template.csv",
  "/_next/static/chunks/main.js",
  "/api/images/a/b.jpg",
]) {
  expectEqual(`real file passes: ${real}`, isMissingFileAddress(real), false);
}
// With the guard's real disk check: every file actually in public/ passes
// (walked from disk, so a new font or template is covered automatically),
// and a missing one inside a static folder, or anything below a top-level
// file, is "Page not found".
const publicDir = join(process.cwd(), "public");
expectEqual(
  "STATIC_ROOT_FOLDERS lists exactly the folders in public/",
  [...STATIC_ROOT_FOLDERS].sort(),
  readdirSync(publicDir).filter((f) => statSync(join(publicDir, f)).isDirectory()).sort(),
);
function walkPublic(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const full = join(dir, f);
    return statSync(full).isDirectory() ? walkPublic(full) : [relative(publicDir, full).split(sep).join("/")];
  });
}
const publicFiles = walkPublic(publicDir);
for (const file of publicFiles) {
  const address = "/" + file.split("/").map(encodeURIComponent).join("/");
  if (isMissingFileAddress(address, publicFileExists)) {
    expectEqual(`real public file passes the disk check: ${address}`, true, false);
  }
}
expectEqual(`walked every public file (${publicFiles.length})`, publicFiles.length > 10, true);
for (const real of [
  "/templates/market-stats-template.csv",
  "/map/fonts/Noto%20Sans%20Regular/0-255.pbf",
  "/map/sprites/light.json",
  "/map/mapbox-gl-rtl-text.js",
  "/robots.txt",
  "/sitemap.xml",
  "/favicon.ico",
  "/og-default.jpg",
]) {
  expectEqual(`real file passes with the disk check: ${real}`, isMissingFileAddress(real, publicFileExists), false);
}
for (const junk of [
  "/templates/nope.csv",
  "/map/nope.js",
  "/map/fonts/Noto%20Sans%20Regular/nope.pbf",
  "/map/fonts/%2e%2e/%2e%2e/package.json",
  "/robots.txt/x",
  "/og-default.jpg/x",
  "/file.svg/x",
  "/sitemap.xml/a.b",
]) {
  expectEqual(`missing file under a real one: ${junk}`, isMissingFileAddress(junk, publicFileExists), true);
}
expectEqual("a folder address is a file only if it is a file", publicFileExists("map"), false);
expectEqual("nothing outside public/ is a public file", publicFileExists("../package.json"), false);
expectEqual("no public folder at all: fail open", publicFileExists("x.csv", join(publicDir, "does-not-exist")), true);
expectEqual("without the disk check, static folders count as real", isMissingFileAddress("/templates/nope.csv"), false);

for (const junk of ["/wp-login.php", "/.env", "/xmlrpc.php", "/.git/config", "/admin/x.php", "/apple-touch-icon.png"]) {
  expectEqual(`missing file: ${junk}`, isMissingFileAddress(junk), true);
}
expectEqual("language address is not a missing file", isMissingFileAddress("/en/wp-login.php"), false);
expectEqual("dot-free address is left to the language redirect", isMissingFileAddress("/nowhere"), false);
expectEqual("home is not a missing file", isMissingFileAddress("/"), false);

expectEqual("chosen language wins", preferredLocale("ar", "en-US,en;q=0.9"), "ar");
expectEqual("browser language", preferredLocale(undefined, "ar-OM,ar;q=0.9,en;q=0.8"), "ar");
expectEqual("browser weights", preferredLocale(undefined, "fr;q=1,en;q=0.5,ar;q=0.7"), "ar");
expectEqual("no preference → English", preferredLocale(undefined, null), "en");
expectEqual("unknown cookie ignored", preferredLocale("de", "de-DE"), "en");

if (failures > 0) {
  console.error(`\n${failures} not-found routing test(s) failed`);
  process.exit(1);
}
console.log("\nAll not-found routing tests passed");
