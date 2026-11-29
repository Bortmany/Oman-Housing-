// A "page does not exist" screen must answer with a real not-found (HTTP 404),
// never "OK" (200). Next.js sends "OK" the moment a loading skeleton
// (loading.tsx) starts showing, so the check that calls notFound() has to sit
// ABOVE every skeleton on the way to the page. This scans the route folders
// for the pages that must answer 404 to a stranger. Run with: npm run test:unit
import { existsSync, readFileSync } from "node:fs";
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
 * Walk from the app folder down to `route`; the first file that calls
 * notFound() (a layout, or finally the page) must come before any
 * loading.tsx. Within one folder, the layout wraps that folder's skeleton,
 * and the skeleton wraps the page.
 */
function notFoundBeforeSkeleton(route: string): boolean {
  const parts = route.split("/");
  let dir = APP;
  for (let i = 0; i <= parts.length; i++) {
    const calls = (file: string) =>
      existsSync(path.join(dir, file)) && /notFound\(\)/.test(readFileSync(path.join(dir, file), "utf8"));
    if (calls("layout.tsx")) return true;
    if (existsSync(path.join(dir, "loading.tsx"))) return false;
    if (i === parts.length) return calls("page.tsx");
    dir = path.join(dir, parts[i]);
  }
  return false;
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
// The owner's list of listings still has its own loading skeleton.
expectEqual(
  "owner listings list keeps its skeleton",
  existsSync(path.join(APP, "[locale]/(app)/account/listings/(list)/loading.tsx")),
  true,
);

if (failures > 0) {
  console.error(`\n${failures} not-found status test(s) failed`);
  process.exit(1);
}
console.log("\nAll not-found status tests passed.");
