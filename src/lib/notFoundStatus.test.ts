// A "page does not exist" screen must answer with a real not-found (HTTP 404),
// never "OK" (200). Next.js sends "OK" the moment a loading skeleton
// (loading.tsx) starts showing, so the check that calls notFound() has to sit
// ABOVE every skeleton on the way to the page. This scans the route folders
// for the pages that must answer 404 to a stranger. Run with: npm run test:unit
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

let failures = 0;
function expectEqual<T>(label: string, actual: T, expected: T) {
  if (actual !== expected) {
    console.error(`FAIL ${label}: expected ${expected}, got ${actual}`);
    failures++;
  } else console.log(`ok   ${label}`);
}

const APP = path.join(process.cwd(), "src", "app");

/**
 * The file that does this route's own "does it exist?" check is the layout in
 * the route's last folder if that calls notFound(), otherwise the page. No
 * loading.tsx may sit above that file on the way down from the app folder
 * (within one folder, the layout wraps that folder's skeleton, and the
 * skeleton wraps the page). The locale layout's own notFound() (unknown
 * language) does not count — it says nothing about this route's record.
 */
function notFoundBeforeSkeleton(route: string): boolean {
  const calls = (dir: string, file: string) =>
    existsSync(path.join(dir, file)) && /notFound\(\)/.test(readFileSync(path.join(dir, file), "utf8"));
  const parts = route.split("/");
  const dirs = [APP];
  for (const part of parts) dirs.push(path.join(dirs[dirs.length - 1], part));
  const leaf = dirs[dirs.length - 1];
  const checkInLayout = calls(leaf, "layout.tsx");
  if (!checkInLayout && !calls(leaf, "page.tsx")) return false;
  // Skeletons above the leaf folder, plus the leaf's own when the page checks.
  const above = checkInLayout ? dirs.slice(0, -1) : dirs;
  return above.every((dir) => !existsSync(path.join(dir, "loading.tsx")));
}

// Someone else's listing (or a missing one) on the owner's edit page.
expectEqual(
  "owner listing page: someone else's listing is a real 404",
  notFoundBeforeSkeleton("[locale]/(app)/account/listings/[id]"),
  true,
);
// The pay-to-feature page for someone else's listing.
expectEqual(
  "feature page: someone else's listing is a real 404",
  notFoundBeforeSkeleton("[locale]/(app)/feature/[listingId]"),
  true,
);
// An unknown neighbourhood (/en/market/no-such-hood).
expectEqual(
  "neighbourhood page: an unknown neighbourhood is a real 404",
  notFoundBeforeSkeleton("[locale]/(public)/market/[neighborhood]"),
  true,
);
// Another agency's (or a missing) listing in the agency portal.
expectEqual(
  "agency listing page: someone else's listing is a real 404",
  notFoundBeforeSkeleton("[locale]/(agency)/agency/listings/[id]"),
  true,
);
// Admin edit pages for a missing record.
for (const kind of ["ads", "listings", "properties"]) {
  expectEqual(
    `admin ${kind} edit page: a missing record is a real 404`,
    notFoundBeforeSkeleton(`[locale]/(admin)/admin/${kind}/[id]`),
    true,
  );
}
// Public pages that check in the page itself, with no skeleton above.
expectEqual(
  "home page: a missing or hidden home is a real 404",
  notFoundBeforeSkeleton("[locale]/(public)/properties/[id]"),
  true,
);
expectEqual(
  "feature page: an unknown payment result is a real 404",
  notFoundBeforeSkeleton("[locale]/(app)/feature/result"),
  true,
);
// Every page that calls notFound() is covered by a check above (so a new
// skeleton added in the wrong place fails here, not in front of a visitor).
function pagesCallingNotFound(dir: string, rel = ""): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const sub = path.join(dir, entry.name);
    const subRel = rel ? `${rel}/${entry.name}` : entry.name;
    const page = path.join(sub, "page.tsx");
    if (existsSync(page) && /notFound\(\)/.test(readFileSync(page, "utf8"))) out.push(subRel);
    out.push(...pagesCallingNotFound(sub, subRel));
  }
  return out;
}
const allRoutes = pagesCallingNotFound(APP);
expectEqual("found the pages that call notFound()", allRoutes.length >= 8, true);
for (const route of allRoutes) {
  expectEqual(`${route}: not-found check sits above every skeleton`, notFoundBeforeSkeleton(route), true);
}
// The lists and dashboards keep their loading skeletons.
for (const list of [
  "[locale]/(public)/market/(index)",
  "[locale]/(agency)/agency/listings/(list)",
  "[locale]/(agency)/agency/(home)",
  "[locale]/(admin)/admin/(home)",
  "[locale]/(admin)/admin/listings/(list)",
]) {
  expectEqual(`${list} keeps its skeleton`, existsSync(path.join(APP, list, "loading.tsx")), true);
}
// The owner's list of listings still has its own loading skeleton.
expectEqual(
  "owner listings list keeps its skeleton",
  existsSync(path.join(APP, "[locale]/(app)/account/listings/(list)/loading.tsx")),
  true,
);

// Not-found pages are built in the browser, where React warns about any
// plain <script> tag in the layout (the dev "1 Issue" badge). The pre-paint
// theme script goes through ThemeInitScript, which marks itself as data there.
const layoutSource = readFileSync(path.join(APP, "[locale]", "layout.tsx"), "utf8");
expectEqual("locale layout has no plain <script> tag", /<script[\s>]/.test(layoutSource), false);
expectEqual("locale layout uses ThemeInitScript", /<ThemeInitScript \/>/.test(layoutSource), true);
const initSource = readFileSync(path.join(process.cwd(), "src/components/theme/ThemeInitScript.tsx"), "utf8");
expectEqual(
  "ThemeInitScript is plain data when the browser builds it",
  /typeof window !== "undefined"/.test(initSource) && /"text\/plain"/.test(initSource),
  true,
);

if (failures > 0) {
  console.error(`\n${failures} not-found status test(s) failed`);
  process.exit(1);
}
console.log("\nAll not-found status tests passed.");
